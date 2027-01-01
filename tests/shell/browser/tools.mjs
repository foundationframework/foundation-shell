// PLT-W1-62 — the tooling the browser conformance run needs.
//
// The workspace installs Playwright and esbuild as transitive dependencies of other projects
// (`apps/ottili-foundation-web` and `vitest`), so they are not resolvable as bare specifiers
// from this directory. They are resolved from the pnpm store instead, which is deterministic
// because the lockfile is frozen: the same tree produces the same paths on every machine.

import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

/** The repository root, five levels above `packages/foundation-shell/tests/shell/browser`. */
export const REPO_ROOT = resolve(HERE, '../../../../..');

/** This directory. */
export const HERE_DIR = HERE;

/** Where the built harness and the run's artefacts live. */
export const WORK_DIR = join(REPO_ROOT, '.truth', 'PLT-W1-62');

/**
 * Finds a package inside the pnpm store.
 *
 * @param {string} storeDir the directory of the store package, e.g. `esbuild@0.21.5`
 * @param {string} relative the path inside it, e.g. `node_modules/esbuild/lib/main.js`
 * @returns {string} the absolute path
 */
function fromStore(storeDir, relative) {
  const store = join(REPO_ROOT, 'node_modules', '.pnpm');
  if (!existsSync(store)) {
    throw new Error(
      `the pnpm store is missing at ${store} — run "pnpm install --frozen-lockfile" before the browser run`,
    );
  }
  const candidates = readdirSync(store)
    .filter((entry) => entry.startsWith(storeDir))
    .sort();
  for (const candidate of candidates) {
    const absolute = join(store, candidate, relative);
    if (existsSync(absolute)) return absolute;
  }
  throw new Error(`${storeDir} is not installed in the pnpm store (${store})`);
}

/** The esbuild build API, resolved from the store. */
export async function loadEsbuild() {
  const entry = fromStore('esbuild@', join('node_modules', 'esbuild', 'lib', 'main.js'));
  const mod = await import(pathToFileURL(entry).href);
  return mod.default ?? mod;
}

/** The absolute path of the installed `@playwright/test` package. */
export function playwrightTestPath() {
  return fromStore(
    '@playwright+test@',
    join('node_modules', '@playwright', 'test', 'index.js'),
  );
}

/** The absolute path of the installed `playwright` CLI. */
export function playwrightCliPath() {
  return fromStore('@playwright+test@', join('node_modules', '@playwright', 'test', 'cli.js'));
}

/** The axe-core build the accessibility run injects into the page. */
export function axeCorePath() {
  const path = join(REPO_ROOT, 'node_modules', 'axe-core', 'axe.min.js');
  if (!existsSync(path)) {
    throw new Error(`axe-core is not installed at ${path} — run "pnpm install --frozen-lockfile"`);
  }
  return path;
}
