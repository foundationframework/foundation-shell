// PLT-W1-62 — the performance of the shell and the memory of its cycles.
//
// The shell is on every route of every product of the platform, so its cost is paid all day.
// The run therefore measures two things in a real Chromium against the real components:
//
// 1. the render cost of the largest supported data size (10,000 rows), measured with the
//    Performance API — marks and a measure, not a stopwatch around the whole page;
// 2. the memory of 200 mount/unmount cycles — the heap, the listeners and the observers.
//
// A shell that grows the heap or keeps a listener behind is a defect that no functional test
// finds: the page still works, it just gets slower every hour.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test } from '../../../../tests/shell/browser/pw.mjs';
import { REPO_ROOT } from '../../../../tests/shell/browser/tools.mjs';
import {
  LARGEST_SUPPORTED_DATA_SIZE,
  MEMORY_BUDGET_BYTES,
  MEMORY_CYCLES,
  RENDER_BUDGET_MS,
} from '../../../../tests/shell/performance-budget.mjs';

/** The largest supported data size. */
const ROWS = LARGEST_SUPPORTED_DATA_SIZE;
/** The number of mount/unmount cycles the memory run performs. */
const CYCLES = MEMORY_CYCLES;

/**
 * Opens the performance harness.
 *
 * @param {import('@playwright/test').Page} page the page
 */
async function openPerf(page) {
  await page.goto('/perf.html');
  await page.waitForFunction(() => window.__perf !== undefined);
}

/**
 * Writes a measurement into the job's evidence file.
 *
 * The budgets are enforced; the measurements are recorded, so the numbers the README
 * publishes can be traced to a run instead of to an estimate.
 *
 * @param {string} name the name of the measurement
 * @param {object} value the measurement
 */
function record(name, value) {
  const directory = join(REPO_ROOT, '.truth', 'PLT-W1-62');
  mkdirSync(directory, { recursive: true });
  const file = join(directory, 'performance.json');
  const previous = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  writeFileSync(
    file,
    JSON.stringify({ ...previous, [name]: value, measuredAt: new Date().toISOString() }, null, 2),
  );
}

/**
 * Mounts the shell with the given data size and returns the measurement.
 *
 * @param {import('@playwright/test').Page} page the page
 * @param {number} rows how many rows the shell renders
 * @param {string} scenario which surface carries the rows
 */
async function measure(page, rows, scenario) {
  return page.evaluate((options) => window.__perf.measure(options), { rows, scenario });
}

/**
 * Collects the garbage of the page.
 *
 * Without it the heap holds the garbage of every cycle, and the measurement would report the
 * work of the collector instead of the work of the shell.
 *
 * @param {import('@playwright/test').Page} page the page
 */
async function collectGarbage(page) {
  const client = await page.context().newCDPSession(page);
  await client.send('HeapProfiler.collectGarbage');
  await client.detach();
}

test('the navigation of 10,000 entries renders inside the budget', async ({ page }) => {
  await openPerf(page);
  const measurement = await measure(page, ROWS, 'navigation');
  record('navigation', measurement);
  expect(measurement.duration).toBeGreaterThan(0);
  expect(
    measurement.duration,
    `10,000 navigation entries took ${measurement.duration.toFixed(1)} ms, the budget is ${RENDER_BUDGET_MS} ms`,
  ).toBeLessThanOrEqual(RENDER_BUDGET_MS);
  expect(
    measurement.nodes,
    `the navigation rendered ${measurement.nodes} DOM nodes for ${ROWS} rows — the rows did not reach the DOM`,
  ).toBeGreaterThan(ROWS);
});

test('the inbox of 10,000 notifications renders inside the budget', async ({ page }) => {
  await openPerf(page);
  const measurement = await measure(page, ROWS, 'inbox');
  record('inbox', measurement);
  expect(measurement.duration).toBeGreaterThan(0);
  expect(
    measurement.duration,
    `10,000 notifications took ${measurement.duration.toFixed(1)} ms, the budget is ${RENDER_BUDGET_MS} ms`,
  ).toBeLessThanOrEqual(RENDER_BUDGET_MS);
  expect(measurement.nodes).toBeGreaterThan(ROWS);
});

test('the render of the largest data size is not quadratic', async ({ page }) => {
  await openPerf(page);
  const small = await measure(page, 1_000, 'navigation');
  const large = await measure(page, 10_000, 'navigation');
  // Ten times the rows must not cost a hundred times the time. The slack absorbs the noise
  // of a shared host; a quadratic render costs two orders of magnitude more.
  record('quadratic', { small: small.duration, large: large.duration, rows: ROWS });
  const limit = small.duration * 20 + 500;
  expect(
    large.duration,
    `1,000 entries took ${small.duration.toFixed(1)} ms and 10,000 entries took ${large.duration.toFixed(1)} ms — ` +
      `the render is quadratic (the limit is ${limit.toFixed(1)} ms)`,
  ).toBeLessThanOrEqual(limit);
});

test('200 mount/unmount cycles leave no listener, no observer and no heap behind', async ({ page }) => {
  await openPerf(page);

  // The warm-up cycle pays for what the first mount costs once: the framework's own caches,
  // the browser's listeners. What the cycles after it add is the shell's own doing.
  await page.evaluate(() => window.__perf.cycle({ rows: 8, scenario: 'navigation' }));
  await collectGarbage(page);
  const before = await page.evaluate(() => window.__perf.counters());
  const heapBefore = await page.evaluate(() => window.__perf.heap());
  expect(heapBefore, 'the browser does not report the heap — the memory run proves nothing').not.toBeNull();

  await page.evaluate(async (count) => {
    for (let index = 0; index < count; index += 1) {
      await window.__perf.cycle({ rows: 8, scenario: 'navigation' });
    }
  }, CYCLES);

  await collectGarbage(page);
  const after = await page.evaluate(() => window.__perf.counters());
  const heapAfter = await page.evaluate(() => window.__perf.heap());

  expect(after.containerChildren, 'the container still holds the mounted tree').toBe(0);
  expect(
    after.nodes,
    `the document holds ${after.nodes} elements after the cycles, it held ${before.nodes} before them — the mounted tree was not released`,
  ).toBe(before.nodes);

  // The listeners of the mount have to be gone with the mount.
  expect(
    after.documentListeners,
    `the document holds ${after.documentListeners} listeners after the cycles (${after.documentListenerTypes.join(', ')}), it held ${before.documentListeners} before them`,
  ).toBe(before.documentListeners);
  expect(
    after.windowListeners,
    `the window holds ${after.windowListeners} listeners after the cycles (${after.windowListenerTypes.join(', ')}), it held ${before.windowListeners} before them`,
  ).toBe(before.windowListeners);
  expect(
    after.containerListeners,
    `the container holds ${after.containerListeners} listeners after the cycles, it held ${before.containerListeners} before them`,
  ).toBe(before.containerListeners);

  // The observer of the disclosure has to be disconnected with the mount. The page's own
  // tooling (the run's listener-removal detection) keeps an observer of its own, so the live
  // count is compared with the baseline instead of with zero.
  const created = after.observersCreated - before.observersCreated;
  const disconnected = after.observersDisconnected - before.observersDisconnected;
  expect(created, 'the cycles created no observer at all — the measurement does not see the shell’s own observer').toBeGreaterThan(0);
  expect(
    created,
    `the cycles created ${created} observers and disconnected ${disconnected} of them — a mount leaves an observer behind`,
  ).toBe(disconnected);
  expect(
    after.observersLive,
    `${after.observersLive} observers are connected after ${CYCLES} cycles, ${before.observersLive} were connected before them`,
  ).toBe(before.observersLive);

  record('memory', {
    cycles: CYCLES,
    growthBytes: heapAfter - heapBefore,
    heapBefore,
    heapAfter,
    documentListeners: after.documentListeners,
    windowListeners: after.windowListeners,
    containerListeners: after.containerListeners,
    observersCreated: after.observersCreated - before.observersCreated,
    observersDisconnected: after.observersDisconnected - before.observersDisconnected,
  });
  const growth = heapAfter - heapBefore;
  expect(
    growth,
    `the heap grew by ${(growth / 1024 / 1024).toFixed(2)} MB over ${CYCLES} cycles ` +
      `(the budget is ${MEMORY_BUDGET_BYTES / 1024 / 1024} MB)`,
  ).toBeLessThan(MEMORY_BUDGET_BYTES);
});
