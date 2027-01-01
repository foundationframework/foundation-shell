/**
 * PLT-W1-62 — the shell asks the catalogue only for keys the catalogue has.
 *
 * A missing key is not a missing string: `createTranslator` answers a key it does not know
 * with the key itself, so a component that asks for a key nobody published puts
 * "foundation.navigation.page_list" into the DOM — a raw key in a live region, read out by
 * a screen reader, and invisible to every test that only looks at the visible text.
 *
 * The catalogue belongs to another job, so the shell cannot publish the missing key itself.
 * It can, and must, never ask for one: the check below reads the shell's own components,
 * collects the keys they ask for and proves that every one of them is in the catalogue, in
 * English and in German.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(here, '..', '..');
const repoRoot = path.resolve(packageRoot, '..', '..');
const shellDir = path.join(packageRoot, 'src', 'shell');

/** The catalogue of the design system, the one the shell's components translate with. */
const { DE, EN } = await import(
  path.join(repoRoot, 'packages', 'foundation-design', 'src', 'messages.ts')
);

/** The sources of the shell's own components. */
function shellSources() {
  return fs
    .readdirSync(shellDir)
    .filter((name) => name.endsWith('.ts') || name.endsWith('.tsx'))
    .map((name) => ({ name, source: fs.readFileSync(path.join(shellDir, name), 'utf8') }));
}

/**
 * The string unions the shell declares and the props that carry them.
 *
 * @param {Array<{name: string, source: string}>} sources the sources of the shell
 * @returns {{unions: Map<string, string[]>, properties: Map<string, string>}} the declarations
 */
function declaredTypes(sources) {
  const unions = new Map();
  const properties = new Map();
  for (const { source } of sources) {
    for (const match of source.matchAll(/export type (\w+)\s*=\s*([^;]+);/g)) {
      const body = match[2];
      const members = [...body.matchAll(/'([^']*)'/g)].map((value) => value[1]);
      if (members.length === 0) continue;
      // Only a pure union of string literals describes a set of values; a union that
      // mentions a type is not one.
      const rest = body.replace(/'[^']*'/g, '').replace(/[|\s&]/g, '');
      if (rest !== '') continue;
      unions.set(match[1], members);
    }
    for (const match of source.matchAll(/readonly (\w+)\??:\s*(\w+);/g)) {
      properties.set(match[1], match[2]);
    }
  }
  return { unions, properties };
}

/**
 * The keys a source asks the catalogue for.
 *
 * @param {string} source the source of a component
 * @returns {Array<{key?: string, prefix?: string, expression?: string}>} the keys
 */
function askedKeys(source) {
  const asked = [];
  // A literal key: translate('foundation.state.loading.title')
  for (const match of source.matchAll(/translate\(\s*'([a-z0-9_.]+)'/g)) {
    asked.push({ key: match[1] });
  }
  // A key that goes through the resolver: resolveLabel(labels?.label, 'foundation.…', translate, …)
  // The resolver is how every component asks the catalogue now, so a guard that only reads
  // `translate(` would see almost nothing and would pass without ever looking.
  for (const match of source.matchAll(/resolveLabel\(\s*[^,()]+,\s*'([a-z0-9_.]+)'/g)) {
    asked.push({ key: match[1] });
  }
  // A composed key: translate(`foundation.navigation.page_${variant}`)
  for (const match of source.matchAll(/translate\(\s*`([a-z0-9_.]*)\$\{([a-zA-Z0-9_.]+)\}`/g)) {
    asked.push({ prefix: match[1], expression: match[2] });
  }
  // A key that is held in a map or in a variable and asked for later: 'foundation.state.offline.body'.
  // Every catalogue key of this platform starts with "foundation.", so every literal that starts
  // with it is a key the shell asks for — and a guard that only reads the call sites would miss
  // the keys that are resolved through a map.
  for (const match of source.matchAll(/'(foundation\.[a-z0-9_.]+)'/g)) {
    asked.push({ key: match[1] });
  }
  return asked;
}

const sources = shellSources();
const { unions, properties } = declaredTypes(sources);

/**
 * The keys a composed key stands for, one per value the expression can take.
 *
 * @param {{prefix?: string, expression?: string}} asked the asked key
 * @returns {string[]} the keys
 */
function keysOf(asked) {
  if (asked.key !== undefined) return [asked.key];
  const type = properties.get(asked.expression);
  const members = type === undefined ? [] : (unions.get(type) ?? []);
  return members.map((value) => `${asked.prefix}${value}`);
}

/**
 * The keys a set of sources asks for that the catalogue does not have.
 *
 * @param {Array<{name: string, source: string}>} theSources the sources to read
 * @returns {string[]} the missing keys
 */
function missingKeys(theSources) {
  const missing = [];
  for (const { name, source } of theSources) {
    for (const asked of askedKeys(source)) {
      const keys = keysOf(asked);
      if (keys.length === 0) {
        missing.push(
          `${name}: the composed key \`${asked.prefix}\${${asked.expression}}\` has no known values`,
        );
        continue;
      }
      for (const key of keys) {
        if (EN[key] === undefined) missing.push(`${name}: ${key} is not in the English catalogue`);
        if (DE[key] === undefined) missing.push(`${name}: ${key} is not in the German catalogue`);
      }
    }
  }
  return missing;
}

test('every key the shell asks for is in the catalogue', () => {
  const missing = missingKeys(sources);
  assert.deepEqual(
    missing,
    [],
    `the shell asks the catalogue for keys it does not have — a missing key is answered with the key itself, and the key ends up in the DOM:\n${missing.join('\n')}`,
  );
});

test('the guard sees a key the catalogue does not have', () => {
  // The guard has to be able to fail: a source that asks for a key nobody published — the
  // shape the page template had — has to be reported, in every locale.
  const source = [
    "const label = translate('foundation.navigation.page_list');",
    "const composed = translate(`foundation.navigation.page_${variant}`);",
    "const resolved = resolveLabel(labels?.label, 'foundation.navigation.page_list', translate, 'List');",
    'const known = translate(\'foundation.navigation.main\');',
  ].join('\n');
  const missing = missingKeys([{ name: 'probe.tsx', source }]);
  const reported = new Set(missing);
  for (const variant of ['list', 'detail', 'form', 'dashboard', 'settings', 'blank']) {
    for (const locale of ['English', 'German']) {
      assert.ok(
        reported.has(`probe.tsx: foundation.navigation.page_${variant} is not in the ${locale} catalogue`),
        `the guard does not report the missing key of the ${variant} variant in the ${locale} catalogue: ${missing.join(' | ')}`,
      );
    }
  }
  assert.ok(
    !missing.some((entry) => entry.includes('foundation.navigation.main')),
    'the guard reports a key the catalogue has',
  );
});

test('the guard reads the shell and finds its keys', () => {
  // A check that finds nothing proves nothing: the guard has to see the components.
  const asked = sources.flatMap(({ source }) => askedKeys(source));
  assert.ok(
    asked.length >= 10,
    `the check found only ${asked.length} keys — it does not read the components`,
  );
  assert.ok(
    asked.some((entry) => entry.key === 'foundation.navigation.main'),
    'the check does not see the literal keys of the components',
  );
  assert.ok(
    asked.some((entry) => entry.key === 'foundation.feedback.notifications'),
    'the check does not see the keys the components ask for through the resolver',
  );
});
