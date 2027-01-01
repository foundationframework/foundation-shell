// PLT-W1-62 — unit coverage for the label resolution.
//
// The order is the contract's: the product's own string, then the catalogue, then the English
// development default. The case that matters is the last one — a catalogue that does not have
// the key answers with the key itself, and a key in an `aria-label` is read out by a screen
// reader, so "the catalogue did not answer" has to be detected instead of rendered.

import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveLabel } from '../../src/shell/labels.ts';

/**
 * A catalogue that answers with the key itself for the keys it does not have.
 *
 * @param {Record<string, string>} entries the keys the catalogue has
 * @returns {(key: string) => string} the catalogue
 */
function catalogue(entries) {
  return (key) => (key in entries ? entries[key] : key);
}

const CATALOGUE = catalogue({
  'foundation.feedback.notifications': 'Benachrichtigungen',
  'foundation.navigation.empty': '',
});

test("the product's own string wins over the catalogue and over the default", () => {
  assert.equal(
    resolveLabel('Eigene Benachrichtigungen', 'foundation.feedback.notifications', CATALOGUE, 'Notifications'),
    'Eigene Benachrichtigungen',
  );
});

test('the catalogue answers when the product supplied nothing', () => {
  assert.equal(
    resolveLabel(undefined, 'foundation.feedback.notifications', CATALOGUE, 'Notifications'),
    'Benachrichtigungen',
  );
});

test('a key the catalogue does not have falls back to the default, never to the key', () => {
  const resolved = resolveLabel(undefined, 'foundation.navigation.missing', CATALOGUE, 'Missing');
  assert.equal(resolved, 'Missing');
  assert.notEqual(resolved, 'foundation.navigation.missing');
});

test('an empty catalogue value is no name either, so the default answers', () => {
  assert.equal(resolveLabel(undefined, 'foundation.navigation.empty', CATALOGUE, 'Empty'), 'Empty');
});

test('the resolver is pure: the same inputs give the same answer', () => {
  const first = resolveLabel(undefined, 'foundation.feedback.notifications', CATALOGUE, 'Notifications');
  const second = resolveLabel(undefined, 'foundation.feedback.notifications', CATALOGUE, 'Notifications');
  assert.equal(first, second);
});
