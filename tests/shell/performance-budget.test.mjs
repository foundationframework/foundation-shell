/**
 * PLT-W1-62 — the published performance budget is the enforced one.
 *
 * A budget that only lives in a test is a number nobody can plan with; a budget that only
 * lives in a document is a number nobody checks. The test therefore ties the two together:
 * the README, the browser run and the bundle budget have to state the same numbers.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  BUNDLE_BUDGET_FACTOR,
  LARGEST_SUPPORTED_DATA_SIZE,
  MEMORY_BUDGET_BYTES,
  MEMORY_CYCLES,
  RENDER_BUDGET_MS,
} from './performance-budget.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(here, '..', '..');
const readme = fs.readFileSync(path.join(packageRoot, 'src', 'shell', 'README.md'), 'utf8');
const bundleBudgets = JSON.parse(
  fs.readFileSync(path.join(here, 'bundle-budget.json'), 'utf8'),
);
/** The record of the last browser run. */
const measurement = JSON.parse(
  fs.readFileSync(path.join(here, 'performance-measurement.json'), 'utf8'),
);

test('the README publishes the budget the browser run enforces', () => {
  assert.match(readme, new RegExp(`${LARGEST_SUPPORTED_DATA_SIZE.toLocaleString('en-US')} rows`));
  assert.match(readme, new RegExp(`${RENDER_BUDGET_MS.toLocaleString('en-US')} ms`));
  assert.match(readme, new RegExp(`${MEMORY_CYCLES} mount/unmount cycles`));
  assert.match(readme, new RegExp(`${MEMORY_BUDGET_BYTES / 1024 / 1024} MB`));
});

test('the bundle budget uses the same factor as the published one', () => {
  assert.equal(bundleBudgets.budgetFactor, BUNDLE_BUDGET_FACTOR);
});

test('the budget of the bundle is the measurement plus fifteen per cent', () => {
  for (const [id, budget] of Object.entries(bundleBudgets.budgets)) {
    const measured = bundleBudgets.measured[id];
    assert.ok(measured !== undefined, `no measured size recorded for ${id}`);
    assert.ok(
      budget.bytes <= Math.ceil(measured.bytes * BUNDLE_BUDGET_FACTOR),
      `the budget of ${id} is more than 15 % above the measured size`,
    );
  }
});

test('the README is at most 120 lines', () => {
  const lines = readme.split('\n').length;
  assert.ok(lines <= 120, `the README of the shell is ${lines} lines, the limit is 120`);
});

test('the README publishes the measurements of the last run', () => {
  // The readme quotes the numbers of a run; the record is that run. A readme that quotes a
  // number no run produced is a claim without evidence, so the two are compared here.
  const expected = [
    `${measurement.render.navigation.durationMs} ms`,
    `${measurement.render.inbox.durationMs} ms`,
    `${measurement.scaling.smallDurationMs} ms against ${measurement.scaling.largeDurationMs} ms`,
    `${(measurement.memory.heapGrowthBytes / 1024 / 1024).toFixed(2)} MB`,
    `${measurement.memory.listeners.document} document, ${measurement.memory.listeners.window} window, ${measurement.memory.listeners.container} container`,
    `${measurement.memory.observersCreated} created, ${measurement.memory.observersDisconnected} disconnected`,
  ];
  for (const text of expected) {
    assert.ok(readme.includes(text), `the README does not publish the measured "${text}"`);
  }
});

test('the bundle budget the README publishes is the enforced one', () => {
  for (const [id, budget] of Object.entries(bundleBudgets.budgets)) {
    const measured = bundleBudgets.measured[id];
    for (const text of [
      `${budget.bytes.toLocaleString('en-US')} B`,
      `${budget.gzipBytes.toLocaleString('en-US')} B`,
      `${measured.bytes.toLocaleString('en-US')} B`,
      `${measured.gzipBytes.toLocaleString('en-US')} B`,
    ]) {
      assert.ok(
        readme.includes(text),
        `the README does not publish the bundle size "${text}" of ${id}`,
      );
    }
  }
});

test('the record of the last run agrees with the enforced budgets', () => {
  assert.equal(measurement.render.navigation.rows, LARGEST_SUPPORTED_DATA_SIZE);
  assert.equal(measurement.render.inbox.rows, LARGEST_SUPPORTED_DATA_SIZE);
  assert.equal(measurement.memory.cycles, MEMORY_CYCLES);
  assert.ok(
    measurement.render.navigation.durationMs <= RENDER_BUDGET_MS,
    `the last run measured ${measurement.render.navigation.durationMs} ms, the budget is ${RENDER_BUDGET_MS} ms`,
  );
  assert.ok(
    measurement.render.inbox.durationMs <= RENDER_BUDGET_MS,
    `the last run measured ${measurement.render.inbox.durationMs} ms, the budget is ${RENDER_BUDGET_MS} ms`,
  );
  assert.ok(
    measurement.memory.heapGrowthBytes <= MEMORY_BUDGET_BYTES,
    `the last run grew the heap by ${measurement.memory.heapGrowthBytes} B, the budget is ${MEMORY_BUDGET_BYTES} B`,
  );
  assert.equal(
    measurement.memory.observersCreated,
    measurement.memory.observersDisconnected,
    'the last run left an observer behind',
  );
});
