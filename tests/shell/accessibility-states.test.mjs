/**
 * PLT-W1-62 — the axe run covers every state the platform names.
 *
 * The accessibility run is a browser run, and the browser run is not part of the gate. The
 * guard that a state was not quietly dropped from the run therefore belongs here, in the lane
 * the gate does execute: the spec is read, and every state the platform names has to be in
 * it.
 *
 * The nine states are the ones the platform asks for: loading, empty, error, disabled,
 * invalid, selected, busy, forced colours and reduced motion.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(here, '..', '..');
const spec = fs.readFileSync(
  path.join(packageRoot, 'src', 'shell', 'tests', 'e2e', 'shell-accessibility.spec.mjs'),
  'utf8',
);
const helpers = fs.readFileSync(
  path.join(packageRoot, 'tests', 'shell', 'browser', 'spec-helpers.mjs'),
  'utf8',
);

/** Every state the platform names, and the state of the run that carries it. */
const REQUIRED_STATES = [
  { state: 'module-loading', why: 'loading' },
  { state: 'notifications-empty', why: 'empty' },
  { state: 'module-error', why: 'error' },
  { state: 'session-busy', why: 'disabled and busy' },
  { state: 'search-invalid', why: 'invalid' },
  { state: 'breadcrumbs-collapsed', why: 'selected' },
  { state: 'forced-colors', why: 'forced colours' },
  { state: 'reduced-motion', why: 'reduced motion' },
];

test('the axe run covers every state the platform names', () => {
  for (const required of REQUIRED_STATES) {
    assert.ok(
      spec.includes(`name: '${required.state}'`),
      `the axe run has no state "${required.state}" — the state "${required.why}" is not covered`,
    );
  }
});

test('the axe run allows no serious and no critical finding', () => {
  assert.match(
    spec,
    /unexpectedFindings\(violations\)\)\.toEqual\(\[\]\)/,
    'the axe run does not assert that no unexpected finding is left',
  );
  assert.match(
    helpers,
    /violation\.impact === 'serious' \|\| violation\.impact === 'critical'/,
    'the allowlist of the run does not name the blocking impacts',
  );
});

test('the allowlist of the run cannot go stale', () => {
  assert.match(
    spec,
    /the known finding .* is gone — remove it from the allowlist/,
    'the run does not prove that its allowlist is still real',
  );
});
