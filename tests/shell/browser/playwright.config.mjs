// PLT-W1-62 — the Playwright configuration of the shell's browser conformance run.
//
// The run drives a real Chromium against the harness page. There is one worker: the harness
// is a single document and the run asserts on the document's state, so a second worker would
// only compete for the same CPU on a shared host.

import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { REPO_ROOT } from './tools.mjs';

const PORT = Number(process.env.TRUTH_PORT ?? process.env.SHELL_E2E_PORT ?? 0);
const baseURL = process.env.SHELL_E2E_BASE_URL ?? (PORT === 0 ? 'http://127.0.0.1:41762' : `http://127.0.0.1:${PORT}`);

/**
 * The Chromium the run uses.
 *
 * The host pins the Playwright browser cache to a read-only directory, so the bundled download
 * for the current driver may be missing. The system Chrome is the fallback, exactly as the
 * foundation web app's own configuration does it.
 */
function resolveChromium() {
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    join(process.env.HOME ?? '/root', '.cache/ms-playwright/chromium-1243/chrome-linux64/chrome'),
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate));
}

const executablePath = resolveChromium();

export default {
  testDir: '../../../src/shell/tests/e2e',
  testMatch: '**/*.spec.mjs',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [['list']],
  outputDir: join(REPO_ROOT, '.truth', 'PLT-W1-62', 'playwright'),
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: {
      ...(executablePath ? { executablePath } : {}),
      // The heap measurement of the memory run needs the exact numbers, not the bucketed
      // ones Chromium reports by default.
      args: ['--enable-precise-memory-info'],
    },
  },
};
