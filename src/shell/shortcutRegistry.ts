// @ottili/foundation-shell — subpath "./shell/shortcutRegistry"
//
// The registry model of the keyboard-shortcut framework (PLT-W1-62).
//
// The provider owns the DOM listener, the React state and the overlay/typing rules. The rules
// about *which* chords are live and *who* owns a chord are pure, so they live here: a product
// that builds its own shell binds the same rules, and the unit tests prove them without a
// browser.
//
// The rule that matters: a chord belongs to a *registration*, not to its key. A component that
// registers `Mod+K` and unmounts releases its own registration; a product chord with the same
// key stays bound.

/** One bound chord. */
export interface ShellShortcut {
  /** In `Mod+…` notation; rendered through foundation-ui's `formatShortcut`. */
  readonly keys: string;
  /** Human-readable name shown in the help dialog. */
  readonly label: string;
  /** Called when the chord fires. */
  readonly action: () => void;
}

/** One registration of a chord, owned by the component that registered it. */
export interface ShellShortcutRegistration {
  /** The id of the registration. Ids are unique and never reused. */
  readonly id: number;
  /** The chord this registration binds. */
  readonly shortcut: ShellShortcut;
}

/**
 * The registry of a shell that has no shortcut provider.
 *
 * It is one frozen list and not a new one on every read: a consumer that depends on the
 * registry in an effect would run that effect again and again outside a provider, and a
 * consumer that fills the list would change it for every other consumer.
 */
export const EMPTY_SHORTCUT_REGISTRY: readonly ShellShortcut[] = Object.freeze([]);

/**
 * Merges the product's chords and the chords the components registered.
 *
 * The product's chords come first: when the product and a component claim the same key, the
 * product's action is the one that runs. The result is the list the help dialog shows and the
 * key handler walks.
 *
 * @param product the chords the product bound at the shell root
 * @param registrations the chords the components registered through the hook
 * @returns the live chords, in the order they were bound
 */
export function mergeShortcuts(
  product: readonly ShellShortcut[],
  registrations: readonly ShellShortcutRegistration[],
): ShellShortcut[] {
  const seen = new Set<string>();
  const merged: ShellShortcut[] = [];
  for (const shortcut of [...product, ...registrations.map((entry) => entry.shortcut)]) {
    if (seen.has(shortcut.keys)) continue;
    seen.add(shortcut.keys);
    merged.push(shortcut);
  }
  return merged;
}

/**
 * Releases one registration and keeps the rest.
 *
 * @param registrations the registrations the provider holds
 * @param id the id of the registration to release
 * @returns the registrations that are still live
 */
export function releaseRegistration(
  registrations: readonly ShellShortcutRegistration[],
  id: number,
): ShellShortcutRegistration[] {
  return registrations.filter((entry) => entry.id !== id);
}
