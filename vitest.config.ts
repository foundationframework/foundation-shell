import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { dirname, join, relative, normalize } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const PKG = dirname(fileURLToPath(import.meta.url));
const SRC = join(PKG, 'src');

/**
 * Source files in this package are written with explicit `.js` specifiers (ESM convention,
 * `verbatimModuleSyntax`), but the actual files on disk are `.ts`/`.tsx`. Vite does not rewrite
 * a *relative* `.js` specifier to `.ts` for files outside its own dependency crawl, and tests in
 * `__tests__/` import `../shell/ShellModuleFrame.js` while that file lives in `src/shell/`.
 * This plugin closes both gaps so the test suite resolves against the real source rather than
 * the built `dist/` — keeping the tests a faithful check of what ships.
 */
function sourceResolver() {
  return {
    name: 'ottili-shell-source-resolver',
    resolveId(source: string, importer: string | undefined) {
      if (!importer || !source.startsWith('.')) return null;
      const importerDir = dirname(importer);
      const candidates: string[] = [];
      const bare = join(importerDir, source);
      candidates.push(bare);
      if (source.endsWith('.js')) {
        candidates.push(bare.slice(0, -3) + '.ts');
        candidates.push(bare.slice(0, -3) + '.tsx');
      }
      // Tests live under `__tests__/`. A specifier that walks out of `__tests__/` (e.g.
      // `../shell/X.js` from `__tests__/shell/`) is rewritten against `src/` so the suite
      // resolves the source tree rather than a stale `dist/`.
      const relFromTests = relative(join(PKG, '__tests__'), importerDir);
      if (!relFromTests.startsWith('..') && !relFromTests.startsWith('..\\')) {
        const srcVariant = join(SRC, relFromTests, source.replace(/^\.\.\//, ''));
        candidates.push(srcVariant);
        if (source.endsWith('.js')) {
          candidates.push(srcVariant.slice(0, -3) + '.ts');
          candidates.push(srcVariant.slice(0, -3) + '.tsx');
        }
      }
      for (const candidate of candidates) {
        if (existsSync(candidate)) return candidate;
      }
      return null;
    },
  };
}

export default defineConfig({
  plugins: [react(), sourceResolver()],
  resolve: {
    alias: {
      // SHELL-01: AppShell and the sidebar import these sub-paths of foundation-ui. They must come
      // BEFORE the barrel entry below, which would otherwise capture every `@ottili/foundation-ui/*`.
      '@ottili/foundation-ui/behaviour': fileURLToPath(new URL('../foundation-ui/dist/behaviour.js', import.meta.url)),
      '@ottili/foundation-ui/icons': fileURLToPath(new URL('../foundation-ui/dist/icons.js', import.meta.url)),
      '@ottili/foundation-ui/breakpoints': fileURLToPath(new URL('../foundation-ui/dist/breakpoints.js', import.meta.url)),
      '@ottili/foundation-ui': fileURLToPath(new URL('./tests/shell/ui-shim.ts', import.meta.url)),
      // Reuse foundation-ui's installed test harness rather than duplicating it: the shell
      // package has no node_modules of its own, and pnpm hoists the harness to the sibling.
      '@testing-library/react': fileURLToPath(new URL('../foundation-ui/node_modules/@testing-library/react', import.meta.url)),
    },
  },
  define: { 'process.env.NODE_ENV': '"test"' },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['__tests__/**/*.test.ts', '__tests__/**/*.test.tsx'],
    setupFiles: ['./src/test-setup.ts'],
  },
});
