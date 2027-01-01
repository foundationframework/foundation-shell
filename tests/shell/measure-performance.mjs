/**
 * PLT-W1-62 — the measurement record of the shell's performance run.
 *
 * The browser run measures the render of the largest supported data size and the memory of
 * 200 mount/unmount cycles, and writes the raw numbers into the job's evidence directory
 * (`.truth/PLT-W1-62/performance.json`). A number in an evidence directory is not a record:
 * it is not committed, and nobody can plan with it.
 *
 * This script turns the last run into the committed record
 * (`tests/shell/performance-measurement.json`), and the unit test ties the readme to that
 * record. The readme therefore cannot quote a number that no run produced, and a run that
 * measures something else cannot leave the readme behind.
 *
 *   node tests/shell/measure-performance.mjs --update
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(here, '..', '..');
const repoRoot = path.resolve(packageRoot, '..', '..');

/** The raw measurements of the last browser run. */
const evidenceFile = path.join(repoRoot, '.truth', 'PLT-W1-62', 'performance.json');
/** The committed record. */
const recordFile = path.join(here, 'performance-measurement.json');

if (!fs.existsSync(evidenceFile)) {
  console.error(
    `no measurement to record: ${evidenceFile} does not exist.\n` +
      'Run the browser run first:\n' +
      '  node packages/foundation-shell/tests/shell/browser/run-e2e.mjs',
  );
  process.exit(1);
}

const evidence = JSON.parse(fs.readFileSync(evidenceFile, 'utf8'));

/**
 * The record of the last run.
 *
 * @param {object} raw the raw measurements
 * @returns {object} the record
 */
export function toRecord(raw) {
  return {
    $comment:
      'The measured numbers of the last browser run of the shell. The readme publishes them ' +
      'and the unit test ties the two together, so the readme cannot quote a number that no ' +
      'run produced. Re-record with "node tests/shell/measure-performance.mjs --update" after ' +
      'a run of "node packages/foundation-shell/tests/shell/browser/run-e2e.mjs". The host is ' +
      'shared: the numbers are a ceiling, not a promise.',
    measuredAt: raw.measuredAt ?? null,
    render: {
      navigation: {
        rows: raw.navigation?.rows ?? null,
        durationMs: round(raw.navigation?.duration),
        domNodes: raw.navigation?.nodes ?? null,
      },
      inbox: {
        rows: raw.inbox?.rows ?? null,
        durationMs: round(raw.inbox?.duration),
        domNodes: raw.inbox?.nodes ?? null,
      },
    },
    scaling: {
      smallRows: 1_000,
      smallDurationMs: round(raw.quadratic?.small),
      largeRows: raw.quadratic?.rows ?? null,
      largeDurationMs: round(raw.quadratic?.large),
    },
    memory: {
      cycles: raw.memory?.cycles ?? null,
      heapGrowthBytes: raw.memory?.growthBytes ?? null,
      listeners: {
        document: raw.memory?.documentListeners ?? null,
        window: raw.memory?.windowListeners ?? null,
        container: raw.memory?.containerListeners ?? null,
      },
      observersCreated: raw.memory?.observersCreated ?? null,
      observersDisconnected: raw.memory?.observersDisconnected ?? null,
    },
  };
}

/**
 * Rounds a duration to whole milliseconds.
 *
 * @param {number | undefined} value the duration
 * @returns {number | null} the rounded duration
 */
function round(value) {
  return typeof value === 'number' ? Math.round(value * 10) / 10 : null;
}

const record = toRecord(evidence);
if (process.argv.includes('--update')) {
  fs.writeFileSync(recordFile, `${JSON.stringify(record, null, 2)}\n`);
  console.log(`recorded the measurements of ${record.measuredAt} in ${path.relative(repoRoot, recordFile)}`);
} else {
  console.log(JSON.stringify(record, null, 2));
}
