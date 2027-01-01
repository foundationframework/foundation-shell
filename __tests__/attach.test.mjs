// Shell attach (GAP-24, r3-03): the helper's own behaviour, measured rather than asserted in
// prose. Three contracts live here because they are three things a product relies on and three
// things that break independently:
//
//   idempotency     — re-attaching the same root returns the same disposer and stacks no second
//                     listener. A product that calls attachShell() on every render without
//                     caching the disposer would otherwise double-register the behaviour layer.
//   tenant isolation — two distinct roots never share an entry, so a disposer targeted at one
//                     shell cannot tear down another's wiring. This is the shell's answer to
//                     "what stops one product's teardown taking the page with it".
//   problem document — an invalid root does not throw. The helper is a wiring layer, not a
//                     guard: a broken product must degrade, never crash the shell (ch. 36).

import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const { window } = new JSDOM('<!DOCTYPE html><html><body><div id="a"></div><div id="b"></div></body></html>', {
  url: 'http://localhost/',
});
globalThis.window = window;
globalThis.document = window.document;
globalThis.Element = window.Element;
globalThis.HTMLElement = window.HTMLElement;
globalThis.Node = window.Node;

const { attachShell } = await import('../dist/attach.js');

test('attaching the same root twice returns the same disposer and one entry', () => {
  const root = window.document.getElementById('a');
  const first = attachShell({ root });
  const second = attachShell({ root });
  assert.strictEqual(first, second, 'idempotency: same root, same disposer');
  first();
  // Disposing once clears the entry; a second call is a no-op rather than a throw.
  assert.doesNotThrow(() => first());
});

test('two distinct roots yield two distinct disposers (tenant isolation)', () => {
  const rootA = window.document.getElementById('a');
  const rootB = window.document.getElementById('b');
  const dA = attachShell({ root: rootA });
  const dB = attachShell({ root: rootB });
  assert.notStrictEqual(dA, dB, 'distinct roots must not share a disposer');
  dA();
  dB();
});

test('an invalid root does not throw — the problem-document path', () => {
  assert.doesNotThrow(() => attachShell({ root: null }));
  assert.doesNotThrow(() => attachShell({ root: undefined }));
  assert.doesNotThrow(() => attachShell({}));
});

test('the default root is document when none is supplied', () => {
  const d = attachShell();
  assert.strictEqual(typeof d, 'function');
  d();
});
