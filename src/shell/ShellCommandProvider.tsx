'use client';
// @ottili/foundation-shell — subpath "./shell/ShellCommandProvider"
//
// The React binding of the command registry.
//
// The registry itself (`commandRegistry.ts`) is pure. This file is the part a product uses:
// a provider at the shell root, and a hook a screen calls to register the actions it owns.
//
// The lifecycle is the whole point. A screen registers its actions when it mounts and releases
// them when it unmounts, so the palette never offers an action that belongs to a page the
// actor has left. A screen that forgets to release leaves a dead action behind; the hook
// returns the release function for exactly that reason.
//
// SSR-safe: no window/document at import time.

import * as React from 'react';
import {
  type ReactElement,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  type ShellCommandAction,
  type ShellCommandRegistry,
  createCommandRegistry,
} from './commandRegistry.js';

interface ShellCommandContextValue {
  readonly register: (action: ShellCommandAction) => () => void;
  readonly actions: readonly ShellCommandAction[];
  /** The permissions the actor holds. An action whose permission is not held is not listed. */
  readonly permissions: readonly string[];
  readonly visibleActions: readonly ShellCommandAction[];
}

const ShellCommandContext = React.createContext<ShellCommandContextValue | null>(null);

export interface ShellCommandProviderProps {
  readonly children: ReactNode;
  /** The registry the provider owns. One is created when the caller does not pass one. */
  readonly registry?: ShellCommandRegistry;
  /** The permissions the actor holds. An action the actor may not run is not listed. */
  readonly permissions?: Iterable<string>;
}

/**
 * The provider. It owns the registry and republishes it whenever it changes, so a component
 * that registers an action re-renders the palette that lists it.
 */
export function ShellCommandProvider({
  children,
  registry,
  permissions,
}: ShellCommandProviderProps): ReactElement {
  const owned = useMemo(() => registry ?? createCommandRegistry(), [registry]);
  const [actions, setActions] = useState<readonly ShellCommandAction[]>(owned.list());
  const held = useMemo(() => [...(permissions ?? [])], [permissions]);

  const register = useCallback(
    (action: ShellCommandAction): (() => void) => {
      const release = owned.register(action);
      setActions(owned.list());
      return () => {
        release();
        setActions(owned.list());
      };
    },
    [owned],
  );

  const visibleActions = useMemo(
    () => owned.visible(held),
    // `actions` is the dependency that matters: the registry changes when an action is
    // registered, and the list is republished at the same moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [owned, held, actions],
  );

  const value = useMemo<ShellCommandContextValue>(
    () => ({ register, actions, permissions: held, visibleActions }),
    [register, actions, held, visibleActions],
  );

  return (
    <ShellCommandContext.Provider value={value}>{children}</ShellCommandContext.Provider>
  );
}

/**
 * Registers an action for as long as the calling component is mounted.
 *
 * The action is read through a ref, so a component that renders a new closure on every render
 * keeps one registration instead of registering, releasing and registering again — the same
 * rule the shortcut hook follows.
 */
export function useShellCommand(action: ShellCommandAction): void {
  const context = useContext(ShellCommandContext);
  const register = context?.register;
  const { id, labelKey, permission, group, icon } = action;
  const keywords = useMemo(() => [...(action.keywords ?? [])], [action.keywords]);
  const run = useRef(action.run);
  run.current = action.run;

  useEffect(() => {
    if (register === undefined) {
      // No provider above: an action without a registry is a dead action. Warn once, never
      // throw — a product that uses the hook before the provider mounts must degrade, not crash
      // the shell.
      console.warn('useShellCommand called outside ShellCommandProvider');
      return undefined;
    }
    return register({
      id,
      labelKey,
      run: () => run.current(),
      keywords,
      ...(group === undefined ? {} : { group }),
      ...(icon === undefined ? {} : { icon }),
      ...(permission === undefined ? {} : { permission }),
    });
  }, [register, id, labelKey, keywords, group, icon, permission]);
}

/** Every action the actor may see. The list is empty outside a provider. */
export function useShellCommands(): readonly ShellCommandAction[] {
  const context = useContext(ShellCommandContext);
  return context?.visibleActions ?? [];
}
