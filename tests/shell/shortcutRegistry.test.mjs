// PLT-W1-62 — unit coverage for the shell's shortcut registry.
//
// The rule the registry has to keep: a chord belongs to a *registration*, not to its key. A
// component that registers a chord the product also bound releases only its own registration
// when it unmounts, and the product's chord stays bound.

import assert from 'node:assert/strict';
import test from 'node:test';

import {
  EMPTY_SHORTCUT_REGISTRY,
  mergeShortcuts,
  releaseRegistration,
} from '../../src/shell/shortcutRegistry.ts';

const noop = () => {};

test('the product chords come first and the hook chords follow', () => {
  const merged = mergeShortcuts(
    [{ keys: 'Mod+K', label: 'Palette', action: noop }],
    [{ id: 1, shortcut: { keys: 'Mod+Alt+S', label: 'Probe', action: noop } }],
  );
  assert.deepEqual(
    merged.map((shortcut) => shortcut.keys),
    ['Mod+K', 'Mod+Alt+S'],
  );
});

test('a chord the product bound keeps the product action', () => {
  const productAction = () => 'product';
  const merged = mergeShortcuts(
    [{ keys: 'Mod+K', label: 'Palette', action: productAction }],
    [{ id: 1, shortcut: { keys: 'Mod+K', label: 'Other', action: noop } }],
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0].action, productAction);
});

test('the same key twice in the product list is one chord', () => {
  const merged = mergeShortcuts(
    [
      { keys: 'Mod+K', label: 'First', action: noop },
      { keys: 'Mod+K', label: 'Second', action: noop },
    ],
    [],
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0].label, 'First');
});

test('releasing a registration keeps the other registrations', () => {
  const registrations = [
    { id: 1, shortcut: { keys: 'Mod+Alt+S', label: 'First', action: noop } },
    { id: 2, shortcut: { keys: 'Mod+Alt+D', label: 'Second', action: noop } },
  ];
  const remaining = releaseRegistration(registrations, 1);
  assert.deepEqual(
    remaining.map((entry) => entry.id),
    [2],
  );
});

test('releasing an unknown registration changes nothing', () => {
  const registrations = [{ id: 1, shortcut: { keys: 'Mod+Alt+S', label: 'First', action: noop } }];
  assert.deepEqual(releaseRegistration(registrations, 99), registrations);
});

test('the product chord survives the unmount of a component that claimed the same key', () => {
  const product = [{ keys: 'Mod+K', label: 'Palette', action: noop }];
  const registrations = [{ id: 1, shortcut: { keys: 'Mod+K', label: 'Component', action: noop } }];
  assert.equal(mergeShortcuts(product, registrations).length, 1);

  const afterUnmount = releaseRegistration(registrations, 1);
  const merged = mergeShortcuts(product, afterUnmount);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].label, 'Palette');
});

test('the empty registry is one frozen list and not a new one on every read', () => {
  // A consumer that depends on the registry in an effect must not re-run that effect on every
  // render, and a consumer that fills the list must not change it for every other consumer.
  assert.ok(Object.isFrozen(EMPTY_SHORTCUT_REGISTRY));
  assert.deepEqual(EMPTY_SHORTCUT_REGISTRY, []);
  assert.equal(EMPTY_SHORTCUT_REGISTRY, EMPTY_SHORTCUT_REGISTRY);
});
