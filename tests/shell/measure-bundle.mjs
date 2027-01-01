/**
 * PLT-W1-62 — re-record the bundle budget of the shell.
 *
 *   node packages/foundation-shell/tests/shell/measure-bundle.mjs           # print the numbers
 *   node packages/foundation-shell/tests/shell/measure-bundle.mjs --update  # write them down
 *
 * The budget is the measurement plus fifteen per cent. A bundle that really grew is
 * re-recorded on purpose, in a commit that says why.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ENTRY_POINTS, measure } from './bundle-measure.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const budgetFile = path.join(here, 'bundle-budget.json');
const budgets = JSON.parse(readFileSync(budgetFile, 'utf8'));
const factor = budgets.budgetFactor ?? 1.15;

const measured = {};
for (const entry of ENTRY_POINTS) {
  const measurement = await measure(entry);
  measured[entry.id] = {
    bytes: measurement.bytes,
    gzipBytes: measurement.gzipBytes,
    inputs: measurement.inputCount,
  };
  process.stdout.write(
    `${entry.id}: ${measurement.bytes} B raw / ${measurement.gzipBytes} B gzip (${measurement.inputCount} inputs)\n`,
  );
}

if (process.argv.includes('--update')) {
  budgets.measured = measured;
  budgets.budgets = Object.fromEntries(
    Object.entries(measured).map(([id, size]) => [
      id,
      {
        bytes: Math.ceil(size.bytes * factor),
        gzipBytes: Math.ceil(size.gzipBytes * factor),
        inputs: size.inputs,
      },
    ]),
  );
  budgets.measuredAt = new Date().toISOString().slice(0, 10);
  writeFileSync(budgetFile, `${JSON.stringify(budgets, null, 2)}\n`);
  process.stdout.write(`written: ${budgetFile}\n`);
}
