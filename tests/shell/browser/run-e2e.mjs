// PLT-W1-62 — the runner of the shell's browser conformance run.
//
// It builds the harness, serves it, runs the Playwright specs against a real Chromium and
// stops the server again. It is the command the truth kit's `commands.e2e` should call:
//
//   node packages/foundation-shell/tests/shell/browser/run-e2e.mjs {paths}
//
// The optional paths are the spec files the gate collected; they are passed to Playwright as
// file filters, so a gate that names one spec runs that spec and a gate that names none runs
// the whole suite.

import { spawn } from 'node:child_process';
import { basename, join } from 'node:path';

import { allocatePort } from '../../../../../scripts/truth/port.mjs';

import { buildHarness } from './build.mjs';
import { HERE_DIR, WORK_DIR, playwrightCliPath } from './tools.mjs';
import { startHarnessServer } from './server.mjs';

const filters = process.argv.slice(2).map((argument) => basename(argument));

const harnessDir = await buildHarness();
const port = Number(process.env.TRUTH_PORT ?? 0) || (await allocatePort('PLT-W1-62'));
const server = await startHarnessServer(harnessDir, port);
const baseURL = `http://127.0.0.1:${port}`;
process.stdout.write(`PLT-W1-62: harness served on ${baseURL}\n`);

const cli = playwrightCliPath();
const args = [
  'test',
  '--config',
  join(HERE_DIR, 'playwright.config.mjs'),
  ...filters,
];

const child = spawn(process.execPath, [cli, ...args], {
  cwd: join(HERE_DIR, '../../../..'),
  env: {
    ...process.env,
    TRUTH_PORT: String(port),
    SHELL_E2E_BASE_URL: baseURL,
    SHELL_E2E_WORK_DIR: WORK_DIR,
  },
  stdio: 'inherit',
});

const code = await new Promise((resolve) => {
  child.on('exit', (exitCode) => resolve(exitCode ?? 1));
  child.on('error', () => resolve(1));
});

await server.close();
process.exit(code);
