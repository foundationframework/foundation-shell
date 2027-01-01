/**
 * PLT-W1-62 — the bundle measurement of the shell's published surface.
 *
 * Every public entry point of the shell is bundled on its own, exactly as a consumer who
 * imports that subpath would receive it, and the result is weighed. The measurement is the
 * esbuild metafile, so a budget that is suddenly exceeded can be traced to the file that
 * caused it instead of to "the bundle".
 *
 * The externals are the framework and the design system: both are provided by the host of the
 * shell, and neither is code this job owns. The budget therefore measures the code the shell
 * adds — the part a change in `src/shell/**` can move — while the total cost of the bundle
 * (design system included) is reported next to it as a diagnostic.
 *
 * esbuild is NOT a declared dependency of this package (the manifest is owned by another job),
 * so the binary is resolved from the pnpm store. When it cannot be found the measurement
 * throws: a budget that is not measured is not a budget, so the test never skips.
 */
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

import { loadEsbuild } from './browser/tools.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

/** `packages/foundation-shell` */
export const packageRoot = path.resolve(here, '..', '..');
/** the repository root */
export const repoRoot = path.resolve(packageRoot, '..', '..');

/**
 * The public entry points of the shell, in the order they are measured.
 *
 * Only the subpaths this job owns are budgeted. The other subpaths of the package belong to
 * other jobs, and a budget this job cannot move is a budget that fails for the wrong reason.
 */
export const ENTRY_POINTS = [
  {
    id: 'foundation-shell/shell',
    file: path.join(packageRoot, 'src', 'shell', 'index.ts'),
    description:
      'The "./shell" subpath of @ottili/foundation-shell: the frame, the bell, the account menu, the search, the breadcrumbs, the banner, the session modal, the shortcut framework and the pure logic behind them.',
  },
];

/** The externals every entry point keeps outside the bundle (the host provides them). */
export const EXTERNAL = ['react', 'react-dom', 'react/jsx-runtime', '@ottili/foundation-ui'];

/**
 * Bundle one entry point and report what it weighs and what went into it.
 *
 * @param {{id: string, file: string}} entry the entry point
 * @param {{external?: string[], minify?: boolean}} [options] the measurement options
 * @returns {Promise<{bytes: number, gzipBytes: number, inputs: Array<{file: string, bytes: number}>}>} the measurement
 */
export async function measure(entry, options = {}) {
  const esbuild = await loadEsbuild();
  const result = await esbuild.build({
    absWorkingDir: repoRoot,
    entryPoints: [entry.file],
    bundle: true,
    write: false,
    metafile: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    jsx: 'automatic',
    external: options.external ?? EXTERNAL,
    minify: options.minify ?? true,
    treeShaking: true,
    legalComments: 'none',
    outfile: `${entry.id.replace(/[^a-z0-9]+/gi, '-')}.js`,
    logLevel: 'silent',
  });
  const contents = result.outputFiles[0].contents;
  const inputs = Object.entries(result.metafile.inputs)
    .map(([file, meta]) => ({
      file: path.relative(packageRoot, file).split(path.sep).join('/'),
      bytes: meta.bytes,
    }))
    .sort((left, right) => right.bytes - left.bytes);
  return {
    id: entry.id,
    bytes: contents.byteLength,
    gzipBytes: zlib.gzipSync(contents, { level: 9 }).length,
    inputs,
    inputCount: inputs.length,
  };
}

/**
 * Bundle a synthetic entry point that imports a single primitive of the shell.
 *
 * The barrel is the published entry point, so a consumer that imports one primitive must not
 * pay for the whole family. This measurement proves that the tree shaking works.
 *
 * @param {string} name the primitive to import
 * @returns {Promise<number>} the size of the bundle in bytes
 */
export async function measureSinglePrimitive(name) {
  const esbuild = await loadEsbuild();
  const result = await esbuild.build({
    absWorkingDir: repoRoot,
    stdin: {
      contents: `import { ${name} } from ${JSON.stringify(path.join(packageRoot, 'src', 'shell', 'index.ts'))};\nexport { ${name} };\n`,
      resolveDir: packageRoot,
      loader: 'tsx',
    },
    bundle: true,
    write: false,
    metafile: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    jsx: 'automatic',
    external: EXTERNAL,
    minify: true,
    treeShaking: true,
    legalComments: 'none',
    logLevel: 'silent',
  });
  return result.outputFiles[0].contents.byteLength;
}

/** The committed budget of one entry point. */
export function budgetOf(budgets, id) {
  const budget = budgets?.budgets?.[id];
  if (budget === undefined) {
    throw new Error(`no bundle budget recorded for "${id}" in bundle-budget.json`);
  }
  return budget;
}

/** Whether a measurement stays inside its budget. */
export function withinBudget(measurement, budget) {
  return measurement.bytes <= budget.bytes && measurement.gzipBytes <= budget.gzipBytes;
}
