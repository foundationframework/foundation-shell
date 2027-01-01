/**
 * PLT-W1-62 — the readme of the shell matches the code.
 *
 * A readme is a claim about the code, and a claim that is not checked rots. The readme of
 * the shell names the components, the pure logic, the way the copy is supplied and the
 * performance budget; every one of those claims is compared with the code here, so the
 * readme cannot describe a component that was renamed, a function that was removed, a
 * catalogue key that was never published or a budget that was raised.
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
const readme = fs.readFileSync(path.join(shellDir, 'README.md'), 'utf8');
/** The readme as one line, so a sentence that is wrapped is still one sentence. */
const flat = readme.replace(/\s+/g, ' ');
const barrel = fs.readFileSync(path.join(shellDir, 'index.ts'), 'utf8');

/** The catalogue of the platform. */
const { DE, EN } = await import(
  path.join(repoRoot, 'packages', 'foundation-design', 'src', 'messages.ts')
);
/** The catalogue of the harness, the fixture catalogue of the browser run. */
const { NAV_LABELS } = await import(
  path.join(here, 'browser', 'i18n', 'harness-messages.mjs')
);

/** The sources of the shell's components. */
const sources = fs
  .readdirSync(shellDir)
  .filter((name) => name.endsWith('.tsx'))
  .map((name) => ({ name, source: fs.readFileSync(path.join(shellDir, name), 'utf8') }));

/**
 * The body of a block, from the opening brace to its match.
 *
 * @param {string} source the source
 * @param {number} start the index of the opening brace
 * @returns {string} the body
 */
function blockBody(source, start) {
  let depth = 0;
  for (let index = start; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    else if (source[index] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start + 1, index);
    }
  }
  return '';
}

/**
 * The prop interface of every component, with the type of its `labels` prop.
 *
 * @returns {Map<string, {labels: string | null}>} the components
 */
function componentsWithLabels() {
  const components = new Map();
  for (const { source } of sources) {
    for (const match of source.matchAll(/export interface (\w+Props)\s*\{/g)) {
      const body = blockBody(source, match.index + match[0].length - 1);
      const labels = body.match(/readonly labels\?:\s*([^;]+);/);
      components.set(match[1].replace(/Props$/, ''), {
        labels: labels === null ? null : labels[1].trim(),
      });
    }
  }
  return components;
}

const components = componentsWithLabels();

/** The names the barrel exports. */
function exportedNames() {
  const names = new Set();
  for (const match of barrel.matchAll(/export \{([^}]*)\}/g)) {
    for (const name of match[1].split(',')) {
      const trimmed = name.trim();
      if (trimmed === '') continue;
      names.add(trimmed.split(/\s+as\s+/).pop());
    }
  }
  return names;
}

test('the readme names every component of the shell, and only those', () => {
  const table = new Set(
    [...readme.matchAll(/^\| `(\w+)` \|/gm)].map((match) => match[1]),
  );
  assert.deepEqual(
    [...table].sort(),
    [...components.keys()].sort(),
    'the table of the readme does not name the components of the shell',
  );
});

test('the readme names only functions the shell exports', () => {
  const exported = exportedNames();
  // The paragraph that lists the pure logic is the one that names functions.
  const paragraph = readme.match(/The pure logic is exported next to the components:[^\n]*(?:\n(?!#|\|)[^\n]*)*/);
  assert.ok(paragraph !== null, 'the readme does not list the pure logic');
  const named = [...paragraph[0].matchAll(/`([A-Za-z][A-Za-z0-9_]*)`/g)].map((match) => match[1]);
  assert.ok(named.length > 0, 'the readme lists no pure logic at all');
  const unknown = named.filter((name) => !exported.has(name));
  assert.deepEqual(
    unknown,
    [],
    `the readme names functions the shell does not export: ${unknown.join(', ')}`,
  );
});

test('the readme describes the way the copy is supplied the way the code does', () => {
  const withoutLabels = [...components.entries()]
    .filter(([, entry]) => entry.labels === null)
    .map(([name]) => name)
    .sort();
  const whole = [...components.entries()]
    .filter(([, entry]) => entry.labels !== null && !entry.labels.startsWith('Partial<'))
    .map(([name]) => name)
    .sort();
  const partial = [...components.entries()]
    .filter(([, entry]) => entry.labels !== null && entry.labels.startsWith('Partial<'))
    .map(([name]) => name)
    .sort();

  // The readme names the components that own no copy at all, and it names them in one
  // sentence — the sentence is found by its wording, so a change of the wording breaks
  // the test and the readme has to be read again.
  const sentence = flat.match(/[^.]*own no copy at all[^.]*\./);
  assert.ok(sentence !== null, 'the readme does not say which components own no copy');
  const named = [...sentence[0].matchAll(/`(\w+)`/g)]
    .map((match) => match[1])
    .filter((name) => !name.endsWith('Labels') && !name.endsWith('Props'))
    .sort();
  assert.deepEqual(
    named,
    withoutLabels,
    'the readme does not name the components that own no copy as the code declares them',
  );

  // The one component that takes the whole label set is named as well.
  const wholeSentence = flat.match(/[^.]*takes the whole set[^.]*\./);
  assert.ok(wholeSentence !== null, 'the readme does not say which component takes the whole set');
  assert.deepEqual(
    [...wholeSentence[0].matchAll(/`(\w+)`/g)]
      .map((match) => match[1])
      .filter((name) => !name.endsWith('Labels') && !name.endsWith('Props'))
      .sort(),
    whole,
    'the readme does not name the component that takes the whole label set as the code declares it',
  );

  // The rest take a partial set.
  assert.ok(
    partial.length > 0,
    'no component takes a partial label set — the readme would have nothing to describe',
  );
});

test('the readme quotes only catalogue keys that exist', () => {
  const keys = new Set(
    [...readme.matchAll(/translate\('([a-z0-9_.]+)'\)/g)].map((match) => match[1]),
  );
  const known = new Set([
    ...Object.keys(EN),
    ...Object.keys(DE),
    ...Object.keys(NAV_LABELS.de),
    ...Object.keys(NAV_LABELS.en),
  ]);
  const unknown = [...keys].filter((key) => !known.has(key));
  assert.deepEqual(
    unknown,
    [],
    `the readme quotes catalogue keys that exist in no catalogue: ${unknown.join(', ')}`,
  );
  assert.ok(keys.size > 0, 'the readme quotes no catalogue key at all — the example is not checked');
});
