'use client';
// @ottili/foundation-shell — subpath "./shell/shortcutChord"
//
// The pure keyboard-chord grammar of the shell (PLT-W1-62). It is deliberately free of React
// and of the DOM so it can be unit-tested in node (`node --test`) and reused by the provider,
// the help dialog and the browser conformance run without three copies of the same parser.
//
// A chord is written in `Mod+…` notation: `Mod` is the platform modifier (⌘ on macOS, Ctrl
// elsewhere), the remaining parts are the key and the optional `Shift`/`Alt` qualifiers. The
// grammar is deliberately tiny: one key, at most two modifiers, no sequences — a shell that
// needs sequences owns a command palette instead (ch. 53, ADR-0026).

export interface ParsedChord {
  /** True when the chord requires the platform modifier (⌘ / Ctrl). */
  readonly mod: boolean;
  /** True when the chord requires Shift. */
  readonly shift: boolean;
  /** True when the chord requires Alt (⌥). */
  readonly alt: boolean;
  /** The lower-cased key name, e.g. `k`. */
  readonly key: string;
}

export interface ChordEvent {
  readonly key: string;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
}

/** The modifier names the grammar understands, in the order they are written. */
const MODIFIERS: ReadonlySet<string> = new Set(['mod', 'shift', 'alt']);

/**
 * Parses a chord. `Mod+Shift+K` yields `{mod: true, shift: true, alt: false, key: 'k'}`.
 *
 * The key is the first part that is not a modifier; the rest are qualifiers. A chord without a
 * key (`Mod+`) is not a chord and yields an empty key, which never matches an event.
 */
export function parseChord(keys: string): ParsedChord {
  const parts = keys
    .toLowerCase()
    .split('+')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  const modifiers = parts.filter((part) => MODIFIERS.has(part));
  const key = parts.find((part) => !MODIFIERS.has(part)) ?? '';
  return {
    mod: modifiers.includes('mod'),
    shift: modifiers.includes('shift'),
    alt: modifiers.includes('alt'),
    key,
  };
}

/**
 * True when the event fires the chord.
 *
 * The platform modifier matches ⌘ on macOS and Ctrl everywhere else; a chord without `Mod`
 * never fires while the platform modifier is held, so a bare `?` does not shadow the browser's
 * own Ctrl+? shortcut.
 */
export function chordMatches(chord: string, event: ChordEvent): boolean {
  const parsed = parseChord(chord);
  if (parsed.key.length === 0) return false;
  const eventKey = event.key.toLowerCase();
  // `event.key` is the *character* for printable keys, so Shift+? arrives as `?` and Shift+1 as
  // `!`. A chord that asks for a shifted key is therefore matched against the character.
  if (parsed.key !== eventKey) return false;
  if (parsed.mod !== (event.metaKey || event.ctrlKey)) return false;
  // A letter is typed with and without Shift, so the chord has to say whether it wants Shift:
  // `Mod+K` must not fire while the actor holds Shift down, or a chord the actor did not press
  // runs. A character that carries its own shift state (`?`, `!`, `+`) is the exception — the
  // character *is* the shifted key, so Shift is implied and must not be required.
  const isLetterOrDigit = /^[a-z0-9]$/.test(parsed.key);
  if (isLetterOrDigit && parsed.shift !== event.shiftKey) return false;
  // Alt is never implied: a chord that does not name it must not fire while it is held.
  if (parsed.alt !== event.altKey) return false;
  return true;
}

/**
 * True when the event target is a text-entry surface. A chord must not fire while the actor is
 * typing, or the shell would steal `K` from every search field it renders.
 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (target === null || typeof target !== 'object') return false;
  const element = target as Partial<HTMLElement> & { tagName?: string };
  const tag = typeof element.tagName === 'string' ? element.tagName.toLowerCase() : '';
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  return element.isContentEditable === true;
}

/**
 * Renders a chord for display. `Mod+K` becomes `⌘K` on macOS and `Ctrl+K` everywhere else;
 * the help dialog shows this, so the actor reads the same glyph they have to press.
 */
export function formatChord(chord: string, platform: 'mac' | 'other'): string {
  const parsed = parseChord(chord);
  const parts: string[] = [];
  if (parsed.mod) parts.push(platform === 'mac' ? '⌘' : 'Ctrl');
  if (parsed.alt) parts.push(platform === 'mac' ? '⌥' : 'Alt');
  if (parsed.shift) parts.push(platform === 'mac' ? '⇧' : 'Shift');
  parts.push(parsed.key.length === 0 ? '…' : parsed.key.toUpperCase());
  return parts.join('+');
}

/**
 * The accessibility name of a chord: the glyphs *and* their words, so a screen reader reads
 * "Command K" rather than "command sign K".
 */
export function describeChord(chord: string, platform: 'mac' | 'other'): string {
  const parsed = parseChord(chord);
  const parts: string[] = [];
  if (parsed.mod) parts.push(platform === 'mac' ? 'Command' : 'Control');
  if (parsed.alt) parts.push(platform === 'mac' ? 'Option' : 'Alt');
  if (parsed.shift) parts.push('Shift');
  parts.push(parsed.key.length === 0 ? 'unspecified' : parsed.key.toUpperCase());
  return parts.join(' ');
}

/**
 * The ARIA spelling of a chord, for the `aria-keyshortcuts` attribute.
 *
 * The attribute writes the modifiers with their full names and separates them with a plus,
 * and it takes a space-delimited list — so both platform spellings are announced and the
 * screen reader reads the one that applies to the machine in front of the actor.
 * `Mod+Shift+K` becomes `Control+Shift+K Meta+Shift+K`.
 */
export function ariaKeyShortcuts(chord: string): string {
  const parsed = parseChord(chord);
  const parts: string[] = [];
  if (parsed.shift) parts.push('Shift');
  if (parsed.alt) parts.push('Alt');
  if (parsed.key.length > 0) parts.push(parsed.key.toUpperCase());
  const tail = parts.join('+');
  if (!parsed.mod) return tail;
  return `Control+${tail} Meta+${tail}`;
}

/**
 * True when the user agent belongs to a macOS or iOS device.
 *
 * The shell shows the glyph the actor has to press (⌘ on a Mac, Ctrl everywhere else), so it
 * has to know the platform. The user agent is the only signal that is available while the
 * component renders and absent on the server — the server renders the "other" spelling, which
 * is the safe default for a machine nobody has described yet.
 */
export function isMacUserAgent(userAgent: string): boolean {
  if (typeof userAgent !== 'string' || userAgent.length === 0) return false;
  return /Mac|iPhone|iPad|iPod/i.test(userAgent);
}
