// PLT-W1-62 — unit coverage for the shell's keyboard-chord grammar.
//
// The module under test is pure (no React, no DOM), so it is imported from the TypeScript
// source: the gate runs `node --test` without a build step, and Node 24 strips the types.
// The browser conformance run (`src/shell/tests/e2e/*.spec.mjs`) proves the same grammar
// against a real Chromium; this file proves the edges a browser cannot easily reach.

import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ariaKeyShortcuts,
  chordMatches,
  describeChord,
  formatChord,
  isEditableTarget,
  isMacUserAgent,
  parseChord,
} from '../../src/shell/shortcutChord.ts';

const EVENT = (overrides = {}) => ({
  key: 'k',
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...overrides,
});

test('parseChord reads the modifier set and the key', () => {
  assert.deepEqual(parseChord('Mod+K'), { mod: true, shift: false, alt: false, key: 'k' });
  assert.deepEqual(parseChord('mod+shift+k'), { mod: true, shift: true, alt: false, key: 'k' });
  assert.deepEqual(parseChord('Mod+Alt+Shift+P'), { mod: true, shift: true, alt: true, key: 'p' });
});

test('parseChord is case- and space-insensitive', () => {
  assert.deepEqual(parseChord('MOD + K'), parseChord('mod+k'));
});

test('parseChord of a modifier-only chord carries no key', () => {
  assert.equal(parseChord('Mod+').key, '');
  assert.equal(parseChord('').key, '');
});

test('a chord without Mod never fires while the platform modifier is held', () => {
  assert.equal(chordMatches('K', EVENT({ key: 'k' })), true);
  assert.equal(chordMatches('K', EVENT({ key: 'k', metaKey: true })), false);
  assert.equal(chordMatches('K', EVENT({ key: 'k', ctrlKey: true })), false);
});

test('Mod matches either platform modifier', () => {
  assert.equal(chordMatches('Mod+K', EVENT({ key: 'k', metaKey: true })), true);
  assert.equal(chordMatches('Mod+K', EVENT({ key: 'k', ctrlKey: true })), true);
  assert.equal(chordMatches('Mod+K', EVENT({ key: 'k' })), false);
});

test('a chord fires only for its own key', () => {
  assert.equal(chordMatches('Mod+K', EVENT({ key: 'j', metaKey: true })), false);
  assert.equal(chordMatches('Mod+K', EVENT({ key: 'K', metaKey: true })), true);
});

test('Shift is a qualifier, not a key', () => {
  assert.equal(chordMatches('Mod+Shift+K', EVENT({ key: 'k', metaKey: true })), false);
  assert.equal(chordMatches('Mod+Shift+K', EVENT({ key: 'k', metaKey: true, shiftKey: true })), true);
});

test('Alt is a qualifier as well', () => {
  assert.equal(chordMatches('Mod+Alt+P', EVENT({ key: 'p', metaKey: true })), false);
  assert.equal(chordMatches('Mod+Alt+P', EVENT({ key: 'p', metaKey: true, altKey: true })), true);
});

test('a chord does not fire while a modifier it does not name is held', () => {
  // Ctrl+Shift+K is not the chord the actor pressed: the action of Mod+K must not run.
  assert.equal(chordMatches('Mod+K', EVENT({ key: 'k', ctrlKey: true, shiftKey: true })), false);
  assert.equal(chordMatches('Mod+K', EVENT({ key: 'k', ctrlKey: true, altKey: true })), false);
  assert.equal(chordMatches('Mod+Shift+K', EVENT({ key: 'k', ctrlKey: true })), false);
  assert.equal(chordMatches('Mod+Alt+K', EVENT({ key: 'k', ctrlKey: true })), false);
});

test('a character that carries its own shift state is matched with Shift held', () => {
  // "?" can only be typed with Shift, so the chord owns the shift: the help dialog opens.
  assert.equal(chordMatches('Mod+?', EVENT({ key: '?', ctrlKey: true, shiftKey: true })), true);
  assert.equal(chordMatches('Mod+?', EVENT({ key: '?', ctrlKey: true })), true);
});

test('a chord without a key never matches', () => {
  assert.equal(chordMatches('Mod+', EVENT({ key: 'k', metaKey: true })), false);
  assert.equal(chordMatches('', EVENT({ key: 'k' })), false);
});

test('isEditableTarget recognises the text-entry surfaces', () => {
  assert.equal(isEditableTarget(null), false);
  assert.equal(isEditableTarget({ tagName: 'INPUT' }), true);
  assert.equal(isEditableTarget({ tagName: 'textarea' }), true);
  assert.equal(isEditableTarget({ tagName: 'SELECT' }), true);
  assert.equal(isEditableTarget({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isEditableTarget({ tagName: 'DIV', isContentEditable: false }), false);
  assert.equal(isEditableTarget({ tagName: 'BUTTON' }), false);
});

test('formatChord renders the platform glyphs', () => {
  assert.equal(formatChord('Mod+K', 'mac'), '⌘+K');
  assert.equal(formatChord('Mod+K', 'other'), 'Ctrl+K');
  assert.equal(formatChord('Mod+Shift+K', 'other'), 'Ctrl+Shift+K');
  assert.equal(formatChord('Mod+Shift+K', 'mac'), '⌘+⇧+K');
});

test('describeChord spells the modifiers out for a screen reader', () => {
  assert.equal(describeChord('Mod+K', 'mac'), 'Command K');
  assert.equal(describeChord('Mod+K', 'other'), 'Control K');
  assert.equal(describeChord('Mod+Shift+K', 'other'), 'Control Shift K');
  assert.equal(describeChord('Mod+', 'other'), 'Control unspecified');
});

test('ariaKeyShortcuts writes the ARIA spelling of a chord', () => {
  // The attribute takes a space-delimited list, so both platform spellings are announced and
  // the screen reader reads the one that applies to the machine.
  assert.equal(ariaKeyShortcuts('Mod+K'), 'Control+K Meta+K');
  assert.equal(ariaKeyShortcuts('Mod+Shift+P'), 'Control+Shift+P Meta+Shift+P');
  assert.equal(ariaKeyShortcuts('Mod+Alt+S'), 'Control+Alt+S Meta+Alt+S');
});

test('ariaKeyShortcuts of a chord without the platform modifier names one shortcut', () => {
  assert.equal(ariaKeyShortcuts('Shift+?'), 'Shift+?');
  assert.equal(ariaKeyShortcuts('F1'), 'F1');
});

test('ariaKeyShortcuts of a chord without a key announces nothing', () => {
  assert.equal(ariaKeyShortcuts('Mod+'), 'Control+ Meta+');
});

test('the platform is read from the user agent', () => {
  assert.equal(isMacUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'), true);
  assert.equal(isMacUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), true);
  assert.equal(isMacUserAgent('Mozilla/5.0 (X11; Linux x86_64)'), false);
  assert.equal(isMacUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), false);
});

test('an unknown user agent is no platform at all', () => {
  assert.equal(isMacUserAgent(''), false);
  assert.equal(isMacUserAgent(undefined), false);
});

test('the chord hint follows the platform the actor is on', () => {
  // The hint is the key the actor has to press, so it has to be the key of the machine.
  assert.equal(formatChord('Mod+K', 'mac'), '⌘+K');
  assert.equal(formatChord('Mod+K', 'other'), 'Ctrl+K');
  assert.equal(formatChord('Mod+Shift+P', 'mac'), '⌘+⇧+P');
  assert.equal(formatChord('Mod+Shift+P', 'other'), 'Ctrl+Shift+P');
});
