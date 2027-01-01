// PLT-W1-62 — the shared helpers of the browser conformance run.
//
// The helpers are deliberately thin: they open the harness, read the state the harness exposes
// and run the real accessibility engine. Every assertion stays in the spec, so a reader can see
// what the run proves without following a helper.

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { WORK_DIR } from './tools.mjs';

/** Where the run writes the screenshots a human looks at. */
export const SHOTS_DIR = join(WORK_DIR, 'shots');

/**
 * Opens the harness and waits until the shell has mounted.
 *
 * @param {import('@playwright/test').Page} page the page
 * @returns {Promise<void>} resolves when the shell is ready
 */
export async function openShell(page) {
  mkdirSync(SHOTS_DIR, { recursive: true });
  await page.goto('/');
  await page.waitForFunction(() => window.__shell !== undefined);
  await page.waitForSelector('[data-shell-region="frame"]');
}

/**
 * Reads the harness state.
 *
 * @param {import('@playwright/test').Page} page the page
 * @returns {Promise<any>} the state the shell holds
 */
export function readState(page) {
  return page.evaluate(() => window.__shell.state());
}

/**
 * Runs the real accessibility engine over the page and returns its violations.
 *
 * axe-core is the engine the design system itself is checked with, so the run uses the same
 * rules a reviewer would. The impact is kept so the spec can assert what it means to assert:
 * no serious and no critical finding, in every state.
 *
 * @param {import('@playwright/test').Page} page the page
 * @returns {Promise<Array<{id: string, impact: string, help: string, nodes: string[]}>>} the violations
 */
export async function runAxe(page) {
  await page.addScriptTag({ url: '/axe.min.js' });
  return page.evaluate(async () => {
    const result = await window.axe.run(document);
    return result.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      nodes: violation.nodes.map((node) => node.target.join(' ')),
    }));
  });
}

/**
 * Keeps only the findings that block a release: serious and critical.
 *
 * @param {Array<{id: string, impact: string, help: string, nodes: string[]}>} violations the violations
 * @returns {string[]} a readable report
 */
export function blocking(violations) {
  return violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => `${violation.id} (${violation.impact}): ${violation.help} -> ${violation.nodes.join(', ')}`);
}

/**
 * The findings this run tolerates, each one named with the file that owns it.
 *
 * The list may only shrink. A finding that is not named here fails the run, and the tripwire
 * test in the accessibility spec fails when a named finding is fixed, so a defect that is
 * repaired cannot be left behind in the allowlist.
 */
export const KNOWN_FINDINGS = [
  {
    id: 'listitem',
    owner: 'packages/foundation-shell/src/Sidebar.tsx',
    request: 'CJ-0006',
    why: 'the nested navigation is rendered as a <ul role="group">, which takes the list role away from its <li> children',
    state: 'default',
  },
  {
    id: 'aria-required-children',
    owner: 'packages/foundation-shell/src/switchers.tsx',
    request: 'CJ-0008',
    why: 'the switcher menu is a <div role="menu"> whose only child is the <ul> of the rows, so the menu owns no menu item',
    state: 'company-switcher',
  },
  {
    id: 'aria-required-parent',
    owner: 'packages/foundation-shell/src/switchers.tsx',
    request: 'CJ-0008',
    why: 'every menu item sits in an <li role="none">, and a presentational list item is not a valid parent of a menu item',
    state: 'company-switcher',
  },
  {
    id: 'list',
    owner: 'packages/foundation-shell/src/switchers.tsx',
    request: 'CJ-0008',
    why: 'the <ul class="shell-switcher__list"> keeps the list role while role="none" takes its <li> children out of the accessibility tree',
    state: 'company-switcher',
  },
];

/**
 * The catalogue keys that the shell shows as a name.
 *
 * A name is not only what a user reads: a landmark or a control carries its name in an
 * `aria-label`, and a screen reader reads it out. A name that is a catalogue key is a
 * defect that no test of the visible text finds, because the key is not visible.
 *
 * The keys that are known are listed with the file that owns them. The list may only
 * shrink, and the tripwire in the states spec fails when a named key is gone.
 */
export const KNOWN_RAW_KEYS = [
  {
    key: 'foundation.navigation.primary',
    owner: 'packages/foundation-shell/src/Sidebar.tsx',
    request: 'CJ-0020',
    why: 'the sidebar renders its label key instead of the translated name of the navigation',
  },
];

/**
 * The catalogue keys that the document shows as a name.
 *
 * Every element that carries a name — `aria-label`, `aria-labelledby`, `title` — is read,
 * and a name that is a catalogue key is reported.
 *
 * @param {import('@playwright/test').Page} page the page
 * @returns {Promise<string[]>} the keys
 */
export async function rawCatalogueKeys(page) {
  return page.evaluate(() => {
    const keys = [];
    const seen = new Set();
    for (const element of document.querySelectorAll('[aria-label], [aria-labelledby], [title]')) {
      const values = [];
      const label = element.getAttribute('aria-label');
      if (label !== null) values.push(label);
      const labelledBy = element.getAttribute('aria-labelledby');
      if (labelledBy !== null) {
        for (const id of labelledBy.split(/\s+/)) {
          const target = document.getElementById(id);
          if (target !== null) values.push(target.textContent ?? '');
        }
      }
      const title = element.getAttribute('title');
      if (title !== null) values.push(title);
      for (const value of values) {
        const trimmed = value.trim();
        if (!/^foundation\.[a-zA-Z0-9_.]+$/.test(trimmed)) continue;
        if (seen.has(trimmed)) continue;
        seen.add(trimmed);
        keys.push(trimmed);
      }
    }
    return keys;
  });
}

/**
 * The blocking findings that are not the known ones.
 *
 * @param {Array<{id: string, impact: string, help: string, nodes: string[]}>} violations the violations
 * @returns {string[]} a readable report
 */
export function unexpectedFindings(violations) {
  return blocking(violations).filter(
    (finding) => !KNOWN_FINDINGS.some((known) => finding.startsWith(`${known.id} (`)),
  );
}

/**
 * Writes a screenshot into the job's evidence directory.
 *
 * @param {import('@playwright/test').Page} page the page
 * @param {string} name the file name, without the extension
 * @returns {Promise<string>} the path that was written
 */
export async function shoot(page, name) {
  mkdirSync(SHOTS_DIR, { recursive: true });
  const path = join(SHOTS_DIR, `${name}.png`);
  await page.screenshot({ path });
  return path;
}

/**
 * The chain of focus stops, as a screen reader would walk them.
 *
 * @param {import('@playwright/test').Page} page the page
 * @param {number} count how many stops to walk
 * @returns {Promise<Array<{tag: string, name: string, className: string}>>} the stops
 */
export async function focusStops(page, count) {
  const stops = [];
  for (let index = 0; index < count; index += 1) {
    await page.keyboard.press('Tab');
    stops.push(
      await page.evaluate(() => {
        const element = document.activeElement;
        if (element === null) return { tag: '', name: '', className: '' };
        const label = element.getAttribute('aria-label');
        return {
          tag: element.tagName.toLowerCase(),
          name: label ?? (element.textContent ?? '').trim().slice(0, 60),
          className: typeof element.className === 'string' ? element.className : '',
        };
      }),
    );
  }
  return stops;
}
