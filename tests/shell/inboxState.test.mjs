// PLT-W1-62 — unit coverage for the state of the notification centre.
//
// The rule is one line and it decides what the actor is told: an inbox that is still arriving
// must not read as an inbox that is empty. The browser run proves the same rule in the real
// panel; this file proves the edges — a snapshot without the `loaded` flag, a snapshot with
// items that have not arrived, a snapshot that lost its items.

import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveInboxState } from '../../src/shell/inboxState.ts';

test('a snapshot that has not loaded is loading, however many items it carries', () => {
  assert.equal(resolveInboxState({ items: [], loaded: false }), 'loading');
  assert.equal(resolveInboxState({ items: [{ id: 'n_1' }], loaded: false }), 'loading');
});

test('a loaded snapshot without items is empty', () => {
  assert.equal(resolveInboxState({ items: [], loaded: true }), 'empty');
});

test('a loaded snapshot with items is ready', () => {
  assert.equal(resolveInboxState({ items: [{ id: 'n_1' }], loaded: true }), 'ready');
});

test('a snapshot without the loaded flag is ready when it carries items', () => {
  // The flag is optional: a product that has already resolved its data does not have to say
  // so, and the bell must not read the missing flag as "still loading".
  assert.equal(resolveInboxState({ items: [{ id: 'n_1' }] }), 'ready');
});

test('a snapshot without the loaded flag and without items is empty', () => {
  // The opposite case: without the flag the shell trusts the items it has, and a snapshot
  // that carries none is empty.
  assert.equal(resolveInboxState({ items: [] }), 'empty');
});
