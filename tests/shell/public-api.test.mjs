/**
 * PLT-W1-62 — the contract's public API is the barrel's public API.
 *
 * `docs/shell/CONTRACT.md` § 13.1 names the public surface of the shell: the components, the
 * hooks, the pure helpers and the types. `src/shell/index.ts` is what a consumer can actually
 * import. The two are written by hand, so they drift — and a contract that promises an export
 * the barrel does not have is a promise the consumer breaks on: `import { lazy } from
 * '@ottili/foundation-shell/shell'` is a compile error, and a component whose prop type is not
 * exported cannot be used from TypeScript at all.
 *
 * The check below is two-sided on purpose:
 *
 * 1. every name the contract declares public is exported by the barrel — a promised export that
 *    is missing breaks the consumer that follows the contract;
 * 2. every export of the barrel is declared public by the contract — an export nobody documented
 *    is an API that can change without notice, which is exactly what the contract promises not
 *    to do;
 * 3. no name is both public and internal — the contract contradicted itself over `parseChord`;
 * 4. every name the contract calls internal exists in the sources — the contract named
 *    `isTypingTarget`, a function that has never existed (the function is `isEditableTarget`),
 *    and a reader who looks for it finds nothing;
 * 5. every type of the authoritative type companion (`src/shell/types.ts`) is exported by the
 *    barrel — the companion is the "single entry point for the shape of the contract", so a type
 *    that stops there is a type a consumer cannot name.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(here, '..', '..');
const shellDir = path.join(packageRoot, 'src', 'shell');
const srcDir = path.join(packageRoot, 'src');

const contract = fs.readFileSync(path.join(packageRoot, 'docs', 'shell', 'CONTRACT.md'), 'utf8');
const barrel = fs.readFileSync(path.join(shellDir, 'index.ts'), 'utf8');
const typesBarrel = fs.readFileSync(path.join(shellDir, 'types.ts'), 'utf8');
const flatBarrel = fs.readFileSync(path.join(packageRoot, 'src', 'index.ts'), 'utf8');

/**
 * The names the *flat* barrel of the package does not carry.
 *
 * `docs/shell/CONTRACT.md` § 13.1 declares the public surface as exported from the package `.`
 * barrel **and** from the `./shell` subpath barrel. The flat barrel
 * (`packages/foundation-shell/src/index.ts`) re-exports a hand-written list, and that list is
 * behind: 36 of the names the contract declares public are missing from it. The file is not in
 * this job's owned paths, so the drift is a cross-job request (CJ-0023) and not a change.
 *
 * The allowance is a tripwire in both directions: a name that is neither in the flat barrel nor
 * in this list fails the check (the contract grew and the request was not updated), and a name
 * that *is* in the flat barrel fails it too (the owner of the file repaired it and the
 * allowance has to go).
 */
const FLAT_BARREL_GAP = 'CJ-0023';
const DOCUMENTED_FLAT_BARREL_GAPS = [
  'CapabilityMap',
  'ChordEvent',
  'CompanyCandidate',
  'CompanyOption',
  'CompanyPick',
  'CompanyPickOutcome',
  'CompanySelection',
  'NotificationBellProps',
  'ParsedChord',
  'ShellErrorBoundaryProps',
  'ShellGlobalSearchProps',
  'ShellInboxSnapshot',
  'ShellModuleFrameProps',
  'ShellSessionExpiredProps',
  'ShellShortcutProviderProps',
  'ShellShortcutRegistration',
  'ShellStatusBannerProps',
  'ShellUserMenuProps',
  'chordMatches',
  'describeChord',
  'formatChord',
  'formatCount',
  'formatRelativeTime',
  'formatUnreadCount',
  'intersectCapabilities',
  'isEditableTarget',
  'isMacUserAgent',
  'lazy',
  'mergeShortcuts',
  'parseChord',
  'pickCompany',
  'releaseRegistration',
  'resolveCompanySelection',
  'resolveInboxState',
  'truncateLabel',
  'useOverlayOpen',
];

/** Every source file of the package, as one text. */
const packageSource = fs
  .readdirSync(srcDir, { recursive: true })
  .filter((name) => name.endsWith('.ts') || name.endsWith('.tsx'))
  .map((name) => fs.readFileSync(path.join(srcDir, name), 'utf8'))
  .join('\n');

/**
 * The body of a section of the contract.
 *
 * @param {string} text the contract
 * @param {string} heading the heading of the section, e.g. `### 13.1`
 * @returns {string} the text of the section
 */
function section(text, heading) {
  const start = text.indexOf(heading);
  if (start === -1) return '';
  const rest = text.slice(start + heading.length);
  const end = rest.search(/\n#{2,4} /);
  return end === -1 ? rest : rest.slice(0, end);
}

/**
 * The backticked names of a text.
 *
 * Only names that look like an identifier are read: a path (`src/shell/labels.ts`) is not a
 * symbol, and a path in a sentence must not be mistaken for one.
 *
 * @param {string} text the text
 * @returns {Set<string>} the names
 */
function identifiers(text) {
  const names = new Set();
  for (const match of text.matchAll(/`([A-Za-z_][A-Za-z0-9_]*)`/g)) names.add(match[1]);
  return names;
}

/**
 * The names of the lines that start with a marker.
 *
 * @param {string} text the text
 * @param {string} marker the marker, e.g. `- Public:`
 * @returns {Set<string>} the names
 */
function listedNames(text, marker) {
  const names = new Set();
  for (const line of text.split('\n')) {
    if (!line.trimStart().startsWith(marker)) continue;
    for (const name of identifiers(line)) names.add(name);
  }
  return names;
}

/**
 * The exports of a barrel, split into the runtime names and the type names.
 *
 * @param {string} source the source of the barrel
 * @returns {{runtime: Set<string>, types: Set<string>}} the exports
 */
function barrelExports(source) {
  const runtime = new Set();
  const types = new Set();
  for (const match of source.matchAll(/export\s+(type\s+)?\{([^}]*)\}\s*from/g)) {
    const target = match[1] ? types : runtime;
    for (const part of match[2].split(',')) {
      const name = part.trim().split(/\s+as\s+/).pop()?.trim() ?? '';
      if (name.length > 0) target.add(name);
    }
  }
  return { runtime, types };
}

/**
 * The public and the internal surface of a contract.
 *
 * @param {string} text the contract
 * @returns {{public: Set<string>, internal: Set<string>}} the surface
 */
function contractSurface(text) {
  const publicNames = new Set([
    ...identifiers(section(text, '### 13.1')),
    ...listedNames(text, '- Public:'),
  ]);
  const internalNames = new Set([
    ...identifiers(section(text, '### 13.2')),
    ...listedNames(text, '- Internal:'),
  ]);
  return { public: publicNames, internal: internalNames };
}

/**
 * The names a surface promises but the barrel does not export.
 *
 * @param {string} text the contract
 * @param {string} source the source of the barrel
 * @returns {string[]} the missing names
 */
function missingExports(text, source) {
  const { public: publicNames } = contractSurface(text);
  const exported = barrelExports(source);
  const available = new Set([...exported.runtime, ...exported.types]);
  return [...publicNames].filter((name) => !available.has(name)).sort();
}

/**
 * The names the barrel exports but the contract does not declare.
 *
 * @param {string} text the contract
 * @param {string} source the source of the barrel
 * @returns {string[]} the undeclared names
 */
function undeclaredExports(text, source) {
  const { public: publicNames } = contractSurface(text);
  const exported = barrelExports(source);
  return [...exported.runtime, ...exported.types]
    .filter((name) => !publicNames.has(name))
    .sort();
}

const surface = contractSurface(contract);
const exported = barrelExports(barrel);
const typeCompanion = barrelExports(typesBarrel);

test('every public export the contract declares is exported by the shell barrel', () => {
  const missing = missingExports(contract, barrel);
  assert.deepEqual(
    missing,
    [],
    `the contract promises these exports, but '@ottili/foundation-shell/shell' does not export them — a consumer that follows the contract does not compile:\n${missing.join('\n')}`,
  );
});

test('every export of the shell barrel is declared public by the contract', () => {
  const undeclared = undeclaredExports(contract, barrel);
  assert.deepEqual(
    undeclared,
    [],
    `the shell barrel exports these names, but the contract never declares them — an undocumented export may change without notice:\n${undeclared.join('\n')}`,
  );
});

test('no name is public and internal at the same time', () => {
  const both = [...surface.public].filter((name) => surface.internal.has(name)).sort();
  assert.deepEqual(
    both,
    [],
    `the contract calls these names public and internal at the same time — a reader cannot tell whether they may change:\n${both.join('\n')}`,
  );
});

test('every name the contract calls internal exists in the sources', () => {
  const missing = [...surface.internal]
    .filter((name) => !new RegExp(`\\b${name}\\b`).test(packageSource))
    .sort();
  assert.deepEqual(
    missing,
    [],
    `the contract calls these names internal, but no source of the package holds them — a reader who looks for them finds nothing:\n${missing.join('\n')}`,
  );
});

test('every type of the type companion is exported by the shell barrel', () => {
  const missing = [...typeCompanion.types]
    .filter((name) => !exported.types.has(name))
    .sort();
  assert.deepEqual(
    missing,
    [],
    `the authoritative type companion ('src/shell/types.ts') declares these types, but the barrel does not export them — a consumer cannot name the shape of the contract:\n${missing.join('\n')}`,
  );
});

test('the guard sees a name the barrel does not export', () => {
  // The guard has to be able to fail. A contract that promises an export nobody ships is the
  // defect this check exists for, so the check has to report it.
  const probe = contract.replace(
    '| ShellModuleFrame | `ShellModuleFrame`, `lazyModule`, `lazy`',
    '| ShellModuleFrame | `ShellModuleFrame`, `lazyModule`, `lazy`, `lazyRoute`',
  );
  assert.notEqual(probe, contract, 'the probe did not change the contract');
  assert.ok(
    missingExports(probe, barrel).includes('lazyRoute'),
    'the guard does not report a promised export that the barrel does not ship',
  );
  assert.deepEqual(missingExports(contract, barrel), [], 'the guard reports the real contract');
});

test('the guard sees an export the contract does not declare', () => {
  const probe = barrel.replace(
    "export { resolveInboxState } from './inboxState.js';",
    "export { resolveInboxState, resolveSomethingNew } from './inboxState.js';",
  );
  assert.notEqual(probe, barrel, 'the probe did not change the barrel');
  assert.ok(
    undeclaredExports(contract, probe).includes('resolveSomethingNew'),
    'the guard does not report an export the contract never declares',
  );
  assert.deepEqual(undeclaredExports(contract, barrel), [], 'the guard reports the real barrel');
});

test('the guard sees a name that is public and internal at the same time', () => {
  const probe = contract.replace(
    '- Internal: the `REGION` map.',
    '- Internal: the `REGION` map, `ShellPageTemplate`.',
  );
  assert.notEqual(probe, contract, 'the probe did not change the contract');
  const probeSurface = contractSurface(probe);
  const both = [...probeSurface.public].filter((name) => probeSurface.internal.has(name));
  assert.ok(
    both.includes('ShellPageTemplate'),
    'the guard does not report a name that is public and internal at the same time',
  );
});

test('the guard sees an internal name that does not exist', () => {
  const probe = contract.replace(
    '- Internal: the `REGION` map.',
    '- Internal: the `REGION` map, `theMapThatDoesNotExist`.',
  );
  assert.notEqual(probe, contract, 'the probe did not change the contract');
  const probeSurface = contractSurface(probe);
  const missing = [...probeSurface.internal].filter(
    (name) => !new RegExp(`\\b${name}\\b`).test(packageSource),
  );
  assert.ok(
    missing.includes('theMapThatDoesNotExist'),
    'the guard does not report an internal name that no source holds',
  );
});

/**
 * The drift of the flat barrel: the names the contract declares public that the flat barrel does
 * not carry without the cross-job request naming them, and the names of the allowance that the
 * flat barrel carries all the same.
 *
 * @param {string} text the contract
 * @param {string} source the source of the flat barrel
 * @returns {{undocumented: string[], repaired: string[]}} the drift
 */
function flatBarrelDrift(text, source) {
  const exported = barrelExports(source);
  const available = new Set([...exported.runtime, ...exported.types]);
  const { public: publicNames } = contractSurface(text);
  const missing = [...publicNames].filter((name) => !available.has(name)).sort();
  return {
    undocumented: missing.filter((name) => !DOCUMENTED_FLAT_BARREL_GAPS.includes(name)),
    repaired: DOCUMENTED_FLAT_BARREL_GAPS.filter((name) => available.has(name)).sort(),
  };
}

test('the flat barrel carries the public API, apart from the drift of CJ-0023', () => {
  const drift = flatBarrelDrift(contract, flatBarrel);
  assert.deepEqual(
    drift.undocumented,
    [],
    `the flat barrel of the package does not carry these public names and the cross-job request ${FLAT_BARREL_GAP} does not name them — update the request:\n${drift.undocumented.join('\n')}`,
  );
  // The tripwire: a name of the allowance that the flat barrel now carries means the owner of
  // the file repaired it, and the allowance has to go with it.
  assert.deepEqual(
    drift.repaired,
    [],
    `the flat barrel now carries these names, so the allowance of ${FLAT_BARREL_GAP} is stale — remove them from the list:\n${drift.repaired.join('\n')}`,
  );
});

test('the guard sees a drift the request does not name', () => {
  // The guard has to be able to fail in both directions: a name that nobody asked for, and a
  // name the request names that the owner of the file has repaired.
  const probe = flatBarrel.replace(
    "export { AppShell, useSidebarCollapse } from './AppShell.js';",
    "export { AppShell, useSidebarCollapse, lazy } from './AppShell.js';",
  );
  assert.notEqual(probe, flatBarrel, 'the probe did not change the flat barrel');
  const drift = flatBarrelDrift(contract, probe);
  assert.ok(
    drift.repaired.includes('lazy'),
    'the guard does not report a repaired name whose allowance has gone stale',
  );
  const growing = contract.replace(
    '| ShellPageTemplate | `ShellPageTemplate`, `ShellPageTemplateProps`, `ShellPageVariant` |',
    '| ShellPageTemplate | `ShellPageTemplate`, `ShellPageTemplateProps`, `ShellPageVariant`, `ShellPageTemplateVariant` |',
  );
  assert.notEqual(growing, contract, 'the probe did not change the contract');
  const second = flatBarrelDrift(growing, flatBarrel);
  assert.ok(
    second.undocumented.includes('ShellPageTemplateVariant'),
    'the guard does not report a public name the cross-job request does not name',
  );
});
