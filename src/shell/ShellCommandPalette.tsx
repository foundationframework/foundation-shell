'use client';
// @ottili/foundation-shell — subpath "./shell/ShellCommandPalette"
//
// The command palette, wired to the shell.
//
// The Foundation already owned the palette's surface (`CommandPalette` in
// `@ottili/foundation-ui/overlays`) and its chord (`ShellGlobalSearch`). This component is the
// missing wire between them: it takes the actions a product registered, lists the ones the
// actor may run, and runs the one they pick.
//
// It is a **host**, not a new palette. The dialog, the listbox, the keyboard handling, the
// focus trap and the empty state are the Foundation's; this file decides only *what* is in the
// list and *what happens* when a row is chosen.
//
// Three things this component does that a product's own palette did not:
//
//   * **Permission filtering.** An action whose permission the actor does not hold is not
//     listed — the same predicate the navigation uses, so the rail and the palette agree.
//   * **One chord.** `Mod+K` opens the palette through the Foundation's shortcut framework, so
//     it is discoverable in the keyboard-help dialog and it is suppressed while the actor is
//     typing in a field or a modal overlay is open.
//   * **One surface.** A product registers an action; it does not draw a dialog.
//
// SSR-safe: no window/document at import time.

import {
  type ReactElement,
  useCallback,
  useMemo,
} from 'react';

import { CommandPalette } from '@ottili/foundation-ui/overlays';
import { closeOverlay, openOverlay } from '@ottili/foundation-ui/behaviour';
import { useUi } from '@ottili/foundation-ui';
import type { SearchGroup, SearchResult } from '@ottili/foundation-core/search-provider';

import {
  COMMAND_RESULT_PREFIX,
  matchCommands,
  commandForResult,
  type ShellCommandAction,
} from './commandRegistry.js';
import { useShellCommands } from './ShellCommandProvider.js';
import { useShellShortcut } from './ShellShortcutProvider.js';

/**
 * The overlay id of the palette, when the caller does not name one.
 *
 * The id is in the `ottili-` namespace, not the `shell-` one: `shell-*` is the shell's **CSS
 * class** namespace, and an id that reads like a class asks the stylesheet for a rule that does
 * not exist. Every other overlay id in the Foundation is `ottili-…` for the same reason.
 */
export const DEFAULT_COMMAND_PALETTE_ID = 'ottili-command-palette';

export interface ShellCommandPaletteProps {
  /** The overlay id. The trigger opens this overlay, and the palette is its dialog. */
  readonly id?: string;
  /** The visible label of the chord's trigger, for the keyboard-help dialog. */
  readonly label?: string;
  /** The chord that opens the palette. */
  readonly chord?: string;
}

export function ShellCommandPalette({
  id = DEFAULT_COMMAND_PALETTE_ID,
  label,
  chord = 'mod+k',
}: ShellCommandPaletteProps): ReactElement {
  const { translate } = useUi();
  const actions = useShellCommands();

  const toResult = useCallback(
    (action: ShellCommandAction): SearchResult => ({
      id: `${COMMAND_RESULT_PREFIX}${action.id}`,
      category: 'commands',
      icon: { name: action.icon ?? 'command' },
      title: translate(action.labelKey),
      ...(action.group === undefined ? {} : { contextLabel: action.group }),
      score: 0,
    }),
    [translate],
  );

  /**
   * The local search. The actions are already in memory, so there is nothing to fetch: the
   * promise resolves with the matching rows, and the Foundation's palette treats it like any
   * other provider.
   */
  const search = useCallback(
    async (query: string): Promise<readonly SearchGroup[]> => {
      const matched = matchCommands(actions, query, translate);
      if (matched.length === 0) return [];
      return [
        {
          category: 'commands',
          titleKey: 'foundation.command.category.commands',
          results: matched.map(toResult),
          truncated: false,
        },
      ];
    },
    [actions, translate, toResult],
  );

  const onSelect = useCallback(
    (result: SearchResult) => {
      const action = commandForResult(actions, result.id);
      // The palette closes first: the action may open a dialog of its own, and two overlays
      // fighting over the focus trap is a bug the person feels as "the Escape did nothing".
      closeOverlay(id);
      action?.run();
    },
    [actions, id],
  );

  // The chord. `useShellShortcut` is the Foundation's own framework, so the chord is registered
  // once, is discoverable in the help dialog and is suppressed while a modal is open.
  const open = useCallback(() => {
    openOverlay(id);
  }, [id]);
  useShellShortcut({ keys: chord, label: label ?? translate('foundation.command.palette'), action: open });

  // Before the person types anything, the palette lists the commands the actor may run. The
  // Foundation renders the `recents` group under its own heading, so the heading is overridden:
  // a list of commands is not a list of recently used records.
  const recents = useMemo(() => actions.map(toResult), [actions, toResult]);
  const categoryLabels = useMemo(
    () => ({ recents: translate('foundation.command.category.commands') }),
    [translate],
  );

  return (
    <CommandPalette
      id={id}
      search={search}
      onSelect={onSelect}
      recents={recents}
      categoryLabels={categoryLabels}
    />
  );
}
