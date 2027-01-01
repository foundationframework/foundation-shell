/**
 * PLT-W1-62 — the bundle budget of the shell.
 *
 * The shell is imported by every product of the platform, so its weight is paid on every
 * route of every application. The budget is therefore measured (esbuild metafile) and enforced:
 * a bundle that grows beyond the recorded budget fails the run, and the numbers are published
 * so a consumer can predict what the import costs.
 *
 * The budget is the measurement plus fifteen per cent. The margin covers a legitimate change;
 * it does not cover a regression, and it is not a target to grow into.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ENTRY_POINTS,
  budgetOf,
  measure,
  measureSinglePrimitive,
  withinBudget,
} from './bundle-measure.mjs';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const budgets = JSON.parse(readFileSync(path.join(here, 'bundle-budget.json'), 'utf8'));

/**
 * How far the live measurement may sit away from the recorded one.
 *
 * The bundler is deterministic, so the same source weighs the same on every machine. The
 * margin only absorbs a different bundler version, not a change of the surface.
 */
const DRIFT_TOLERANCE = 0.02;

test('every entry point of the shell has a recorded budget', () => {
  for (const entry of ENTRY_POINTS) {
    const budget = budgetOf(budgets, entry.id);
    assert.ok(budget.bytes > 0, `${entry.id} has no recorded byte budget`);
    assert.ok(budget.gzipBytes > 0, `${entry.id} has no recorded gzip budget`);
  }
});

test('every entry point of the shell stays inside its bundle budget', async () => {
  for (const entry of ENTRY_POINTS) {
    const budget = budgetOf(budgets, entry.id);
    const measurement = await measure(entry);
    assert.ok(
      withinBudget(measurement, budget),
      `${entry.id} bundles to ${measurement.bytes} B raw / ${measurement.gzipBytes} B gzip, ` +
        `the budget is ${budget.bytes} B raw / ${budget.gzipBytes} B gzip ` +
        `(measured ${budgets.measured[entry.id].bytes} B plus ${(budgets.budgetFactor - 1) * 100} %). ` +
        `The largest inputs are: ${measurement.inputs.slice(0, 3).map((input) => input.file).join(', ')}.`,
    );
  }
});

test('the recorded budget is the measurement plus fifteen per cent', () => {
  assert.equal(budgets.budgetFactor, 1.15, 'the budget factor of the shell is fifteen per cent');
  for (const entry of ENTRY_POINTS) {
    const budget = budgetOf(budgets, entry.id);
    const measured = budgets.measured[entry.id];
    assert.ok(measured !== undefined, `no measured size recorded for ${entry.id}`);
    assert.ok(
      budget.bytes <= Math.ceil(measured.bytes * budgets.budgetFactor),
      `${entry.id}: the budget ${budget.bytes} B is more than 15 % above the measured ${measured.bytes} B`,
    );
    assert.ok(
      budget.gzipBytes <= Math.ceil(measured.gzipBytes * budgets.budgetFactor),
      `${entry.id}: the gzip budget ${budget.gzipBytes} B is more than 15 % above the measured ${measured.gzipBytes} B`,
    );
  }
});

test('the recorded measurement still describes the shell', async () => {
  for (const entry of ENTRY_POINTS) {
    const measured = budgets.measured[entry.id];
    const measurement = await measure(entry);
    const drift = Math.abs(measurement.bytes - measured.bytes) / measured.bytes;
    assert.ok(
      drift <= DRIFT_TOLERANCE,
      `${entry.id} bundles to ${measurement.bytes} B while the record says ${measured.bytes} B, ` +
        `${Math.round(drift * 1000) / 10} % apart. Run "node tests/shell/measure-bundle.mjs --update" and commit the result.`,
    );
  }
});

test('the budget guard rejects a measurement above the budget', () => {
  const budget = budgetOf(budgets, 'foundation-shell/shell');
  assert.equal(withinBudget({ bytes: budget.bytes, gzipBytes: budget.gzipBytes }, budget), true);
  assert.equal(withinBudget({ bytes: budget.bytes + 1, gzipBytes: budget.gzipBytes }, budget), false);
  assert.equal(withinBudget({ bytes: budget.bytes, gzipBytes: budget.gzipBytes + 1 }, budget), false);
});

test('the shell drags no framework into the bundle', async () => {
  for (const entry of ENTRY_POINTS) {
    const measurement = await measure(entry);
    const frameworks = measurement.inputs.filter((input) =>
      /node_modules[\\/](react|react-dom|vue|svelte|preact)[\\/]/.test(input.file),
    );
    assert.deepEqual(
      frameworks,
      [],
      `${entry.id} pulls a framework in: ${frameworks.map((input) => input.file).join(', ')}`,
    );
  }
});

test('a consumer that imports one primitive does not pay for the whole family', async () => {
  const whole = await measure(ENTRY_POINTS[0]);
  const single = await measureSinglePrimitive('ShellBreadcrumbs');
  assert.ok(
    single < whole.bytes * 0.5,
    `importing one primitive costs ${single} B against ${whole.bytes} B for the whole barrel — ` +
      'the tree shaking of the barrel does not work',
  );
});
