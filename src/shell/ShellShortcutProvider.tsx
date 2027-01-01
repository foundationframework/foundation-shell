'use client';
// @ottili/foundation-shell — subpath "./shell/ShellShortcutProvider"
//
// Keyboard-shortcut framework (PLT-W1-62). A single registry that maps `Mod+…` chords to
// callbacks, is discoverable by the help dialog, is disabled while a modal overlay holds focus
// and is disabled while the actor is typing into a text field. The framework owns the chord→
// callback map and nothing else: it never decides what a chord does (ch. 53, ADR-0026).
//
// SSR-safe: no window/document at import time. Named exports only. The listener is attached in
// a `useEffect`, so a server-rendered page never sees it.

import * as React from 'react';
import {
  type ReactElement,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { chordMatches, isEditableTarget } from './shortcutChord.js';
import {
  type ShellShortcut,
  type ShellShortcutRegistration,
  EMPTY_SHORTCUT_REGISTRY,
  mergeShortcuts,
  releaseRegistration,
} from './shortcutRegistry.js';

export type { ShellShortcut } from './shortcutRegistry.js';

interface ShortcutContextValue {
  readonly register: (shortcut: ShellShortcut) => () => void;
  readonly shortcuts: readonly ShellShortcut[];
  readonly openHelp: () => void;
}

const ShortcutContext = React.createContext<ShortcutContextValue | null>(null);

/**
 * True while a modal overlay is open.
 *
 * The design system's modal dialog carries `aria-modal="true"`, and the layer around it carries
 * the `hidden` attribute while the dialog is closed — a closed dialog is in the document but it
 * is not open. A modal that is not inside a hidden subtree therefore owns the keyboard, and a
 * chord must not fire under it.
 *
 * The check looks at the document and not at the event target: a chord pressed while the focus
 * sits outside the modal (on the body, after the modal took the focus away) still belongs to
 * the modal.
 *
 * @returns true when a modal overlay is open
 */
function modalIsOpen(): boolean {
  for (const modal of document.querySelectorAll('[aria-modal="true"]')) {
    if (modal.closest('[hidden]') === null) return true;
  }
  return false;
}

export interface ShellShortcutProviderProps {
  readonly children: ReactNode;
  /** Chords the product wants bound at the shell root (e.g. the palette's `Mod+K`). */
  readonly shortcuts?: readonly ShellShortcut[];
  readonly onOpenHelp?: () => void;
  readonly className?: string;
}

/**
 * The framework. Registers shortcuts, suppresses chords while the actor is typing or while a
 * modal overlay (`data-ottili-layer` with `data-modal`) is open, and exposes the registry to
 * the help dialog so every chord is discoverable.
 */
export function ShellShortcutProvider({
  children,
  shortcuts: productShortcuts = [],
  onOpenHelp,
  className,
}: ShellShortcutProviderProps): ReactElement {
  const [registrations, setRegistrations] = useState<ShellShortcutRegistration[]>([]);
  const nextRegistrationId = useRef(0);

  const register = useCallback((shortcut: ShellShortcut): (() => void) => {
    const id = nextRegistrationId.current;
    nextRegistrationId.current += 1;
    setRegistrations((current) => [...current, { id, shortcut }]);
    return () => {
      setRegistrations((current) => releaseRegistration(current, id));
    };
  }, []);

  // The product's chords come first: a chord the product bound stays bound when a component
  // that registered the same key unmounts.
  const registered = useMemo(
    () => mergeShortcuts(productShortcuts, registrations),
    [productShortcuts, registrations],
  );

  const value = useMemo<ShortcutContextValue>(
    () => ({ register, shortcuts: registered, openHelp: () => onOpenHelp?.() }),
    [register, registered, onOpenHelp],
  );

  const onKeyDown = useCallback((event: globalThis.KeyboardEvent) => {
    const target = event.target as Element | null;
    if (isEditableTarget(target)) return;
    // Never fire while a modal overlay is open: the overlay owns the keys. The shell's own
    // drawer is found through the focused element, every other modal through the document.
    if (target?.closest('[data-modal="true"]')) return;
    if (modalIsOpen()) return;

    for (const shortcut of registered) {
      if (chordMatches(shortcut.keys, event)) {
        event.preventDefault();
        shortcut.action();
        return;
      }
    }
  }, [registered]);

  useEffect(() => {
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onKeyDown]);

  return (
    <ShortcutContext.Provider value={value}>
      <div className={`shell-shortcut-provider${className ? ` ${className}` : ''}`} data-shell-region="shortcuts">
        {children}
      </div>
    </ShortcutContext.Provider>
  );
}

/** Hook form for components that want to register a chord at render time. */
export function useShellShortcut(shortcut: ShellShortcut): void {
  const context = React.useContext(ShortcutContext);
  const register = context?.register;
  const keys = shortcut.keys;
  const label = shortcut.label;
  // The action is read through a ref, so a component that renders a new closure on every
  // render keeps one registration instead of registering, releasing and registering again.
  const action = useRef(shortcut.action);
  action.current = shortcut.action;
  const warned = useRef(false);

  useEffect(() => {
    if (register === undefined) {
      // No provider above: a chord without a framework is a dead chord. Warn once, never
      // throw — a product that uses a hook before the provider mounts must degrade, not crash
      // the shell.
      if (!warned.current) {
        warned.current = true;
        console.warn('useShellShortcut called outside ShellShortcutProvider');
      }
      return undefined;
    }
    return register({ keys, label, action: () => action.current() });
  }, [register, keys, label]);
}

export function useShellShortcuts(): readonly ShellShortcut[] {
  const context = React.useContext(ShortcutContext);
  // The empty list is one constant and not a new array on every render: an effect that depends
  // on the registry would run again and again outside a provider.
  return context?.shortcuts ?? EMPTY_SHORTCUT_REGISTRY;
}
