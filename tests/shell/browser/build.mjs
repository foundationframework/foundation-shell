// PLT-W1-62 — bundles the browser harness.
//
// The harness is bundled with esbuild instead of being served by a framework dev server: the
// bundle is what a browser really runs, the build takes seconds, and the run has no dev
// server left behind. The workspace packages are consumed the way a product consumes them —
// from their published `dist/` — while the shell under test is bundled from its source, so the
// conformance run always exercises the code in the tree and never a stale build.
//
// Two pages are built: the harness (the shell as a product wires it) and the performance
// harness (the same shell with the largest data set the platform supports).

import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { HERE_DIR, REPO_ROOT, WORK_DIR, axeCorePath, loadEsbuild } from './tools.mjs';

/**
 * Builds the harness bundles and returns the directory they were written to.
 *
 * @returns {Promise<string>} the output directory
 */
export async function buildHarness() {
  const esbuild = await loadEsbuild();
  const outDir = join(WORK_DIR, 'harness');
  mkdirSync(outDir, { recursive: true });
  copyFileSync(join(HERE_DIR, 'index.html'), join(outDir, 'index.html'));
  copyFileSync(join(HERE_DIR, 'perf.html'), join(outDir, 'perf.html'));
  // axe-core is served next to the harness so the accessibility run injects the real engine
  // into the real page instead of approximating its rules.
  copyFileSync(axeCorePath(), join(outDir, 'axe.min.js'));

  const shared = {
    // The workspace packages are resolved through the shell package's own dependency tree,
    // which is where a product that embeds the shell resolves them too.
    nodePaths: [join(REPO_ROOT, 'packages', 'foundation-shell', 'node_modules')],
    plugins: [
      {
        // The bare `@ottili/foundation-ui` barrel is invalid ESM (a duplicate export), so the
        // run binds the sub-path modules through one shim. See `foundation-ui-shim.mjs`.
        name: 'ottili-foundation-ui-entry',
        setup(build) {
          build.onResolve({ filter: /^@ottili\/foundation-ui$/ }, () => ({
            path: join(HERE_DIR, 'foundation-ui-shim.mjs'),
          }));
        },
      },
    ],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['chrome120'],
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    sourcemap: true,
    logLevel: 'warning',
  };

  await esbuild.build({
    ...shared,
    entryPoints: [join(HERE_DIR, 'harness.mjs')],
    outfile: join(outDir, 'harness.js'),
  });
  await esbuild.build({
    ...shared,
    entryPoints: [join(HERE_DIR, 'perf-harness.mjs')],
    outfile: join(outDir, 'perf.js'),
  });
  return outDir;
}
