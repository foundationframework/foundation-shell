// @ottili/foundation-shell — subpath "./shell/commandRegistry"
//
// The registry of the **actions** the command palette can invoke.
//
// The Foundation already owns the palette's *surface* (`CommandPalette` in
// `@ottili/foundation-ui/overlays`) and its *chord* (`ShellGlobalSearch`, `Mod+K`). What it did
// not own was the list of things the palette can run. A product therefore built its own
// palette — a second dialog, a second keyboard handler, a second list — and the Foundation's
// guardrail rightly flagged it as a duplicate shell.
//
// This module is that missing list. It is a pure registry: no React, no browser API, no I/O.
// A product registers an action; the palette lists the actions the actor may run and invokes
// the one they pick.
//
// Three properties matter, and each is pinned by a test:
//
//   * **An action is addressed by its id, and the last registration of an id wins.** A screen
//     that mounts twice registers the same action; the newest one is the one that runs.
//   * **Registration is symmetric.** `register()` hands back the function that removes the
//     action again, so a screen that unmounts does not leave a dead action in the palette.
//   * **A permission filters the list, and it filters it the same way the navigation does.**
//     The predicate is `holds()` from the navigation builder — the same rule, the same
//     wildcards — so an entry the actor may not open is not in the rail *and* not in the
//     palette. Two filters with two rules is one bug waiting for a day.

import { holds } from '../navigation/build-navigation.js';

/**
 * One action the palette can invoke.
 *
 * `labelKey` rather than `label`: a visible word is a message key, in every product, in every
 * language. The palette resolves it through the catalogue of the active locale.
 */
export interface ShellCommandAction {
  /** The identity of the action. Unique within a registry. */
  readonly id: string;
  /** The catalogue key of the visible label. */
  readonly labelKey: string;
  /** What the action does. The palette calls it and nothing else. */
  readonly run: () => void;
  /** Words that should find the action that its label does not contain. */
  readonly keywords?: readonly string[];
  /** The group the action is listed under. Defaults to the palette's own command group. */
  readonly group?: string;
  /** The permission the actor must hold for the action to be listed. */
  readonly permission?: string;
  /** The icon name shown on the row. */
  readonly icon?: string;
}

/**
 * A registry of actions.
 *
 * The interface is small on purpose: a product registers, the palette reads, and the screen
 * that registered releases when it unmounts.
 */
export interface ShellCommandRegistry {
  /** Registers an action and returns the function that removes it again. */
  register: (action: ShellCommandAction) => () => void;
  /** Removes the action with this id, if there is one. */
  unregister: (id: string) => void;
  /** Every registered action, in registration order. */
  list: () => readonly ShellCommandAction[];
  /** The actions the actor may see: the ones whose permission they hold. */
  visible: (permissions?: Iterable<string>) => readonly ShellCommandAction[];
}

/**
 * A registry.
 *
 * The list is a copy on every read, so a consumer that iterates it while a screen mounts
 * cannot see the list change under it.
 *
 * @param initial the actions the registry starts with
 * @returns the registry
 */
export function createCommandRegistry(initial: readonly ShellCommandAction[] = []): ShellCommandRegistry {
  let actions: ShellCommandAction[] = [...initial];

  const register = (action: ShellCommandAction): (() => void) => {
    actions = [...actions.filter((entry) => entry.id !== action.id), action];
    return () => {
      actions = actions.filter((entry) => entry.id !== action.id);
    };
  };

  const unregister = (id: string): void => {
    actions = actions.filter((entry) => entry.id !== id);
  };

  const list = (): readonly ShellCommandAction[] => [...actions];

  const visible = (permissions?: Iterable<string>): readonly ShellCommandAction[] => {
    if (permissions === undefined) return list();
    const held = new Set(permissions);
    return actions.filter((action) => action.permission === undefined || holds(held, action.permission));
  };

  return { register, unregister, list, visible };
}

/** The prefix that marks a result row as a registered command rather than a search hit. */
export const COMMAND_RESULT_PREFIX = 'command:';

/**
 * The action a result row stands for.
 *
 * A row in the palette carries an id, and the id of a command row is the command's own id
 * behind a prefix — so a row from a search provider and a row from a registered command can
 * never be confused for one another.
 *
 * @param actions the registered actions
 * @param resultId the id of the chosen row
 * @returns the action, or undefined when the row is not a command row
 */
export function commandForResult(
  actions: readonly ShellCommandAction[],
  resultId: string,
): ShellCommandAction | undefined {
  if (!resultId.startsWith(COMMAND_RESULT_PREFIX)) return undefined;
  const id = resultId.slice(COMMAND_RESULT_PREFIX.length);
  return actions.find((action) => action.id === id);
}

/**
 * The actions that match a query.
 *
 * The match is on the **resolved label**, on the keywords and on the id — the three things a
 * person can reasonably type. A query that matches nothing matches nothing: the palette shows
 * its empty state rather than every action.
 *
 * The comparison is case-insensitive and locale-aware where the runtime can. A person who types
 * "Mahn" for "Mahnung" is not helped by a case-sensitive comparison, and the cost of the
 * locale-aware one is a comparison that a runtime without `Intl` cannot do — so the fallback
 * is the case-insensitive one.
 *
 * @param actions the actions to search
 * @param query what the person typed
 * @param translate resolves a label key into the label of the active locale
 * @returns the matching actions, in registry order
 */
export function matchCommands(
  actions: readonly ShellCommandAction[],
  query: string,
  translate: (key: string) => string,
): readonly ShellCommandAction[] {
  const trimmed = query.trim();
  if (trimmed.length === 0) return [];
  const needle = trimmed.toLocaleLowerCase();
  const contains = (value: string): boolean => {
    const haystack = value.toLocaleLowerCase();
    if (haystack.includes(needle)) return true;
    // A locale-aware comparison catches the accents a person may leave out.
    try {
      return haystack.localeCompare(needle, undefined, { sensitivity: 'base' }) === 0;
    } catch {
      return false;
    }
  };
  return actions.filter((action) => {
    if (contains(translate(action.labelKey))) return true;
    if (contains(action.id)) return true;
    return (action.keywords ?? []).some((keyword) => contains(keyword));
  });
}
