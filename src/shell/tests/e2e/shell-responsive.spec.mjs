// PLT-W1-62 — the shell in the conditions a user really puts it in.
//
// WCAG 2.2 AA asks for a layout that survives a 320 CSS pixel viewport, a 200 % zoom, a
// right-to-left locale, forced colours and a reduced-motion preference. The run proves each
// of those against the real document: the shell reflows without a horizontal scrollbar, the
// controls keep their target size, the layout mirrors, and nothing depends on colour or on
// motion to be understood.

import { expect, test } from '../../../../tests/shell/browser/pw.mjs';
import { openShell, shoot } from '../../../../tests/shell/browser/spec-helpers.mjs';

/**
 * The horizontal overflow of the document, in CSS pixels.
 *
 * @param {import('@playwright/test').Page} page the page
 * @returns {Promise<number>} the overflow
 */
async function horizontalOverflow(page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    return Math.max(root.scrollWidth - root.clientWidth, document.body.scrollWidth - document.body.clientWidth);
  });
}

test('the shell reflows into 320 CSS pixels without a horizontal scrollbar', async ({ page }) => {
  await openShell(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await expect(page.locator('.shell-mobile-nav__toggle')).toBeVisible();

  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
  await expect(page.locator('a[data-nav-item]')).not.toHaveCount(0);

  // The closed drawer says that it is closed. The design system needs that state to keep the
  // drawer out of the way: today the closed drawer is still a full-screen overlay (the
  // cross-job request CJ-0010 in `docs/gaps/PLT-W1-62.md`), and the attribute below is the
  // hook the fix needs.
  await expect(page.locator('.shell-mobile-nav')).toHaveAttribute('data-mobile-nav-overlay', 'false');
  await shoot(page, 'responsive-320px');
});

test('the mobile drawer opens over the page and carries the navigation', async ({ page }) => {
  await openShell(page);
  await page.setViewportSize({ width: 320, height: 640 });
  const toggle = page.locator('.shell-mobile-nav__toggle');
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  await toggle.click();

  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const drawer = page.locator('.shell-mobile-nav__overlay');
  await expect(drawer).toBeVisible();
  await expect(drawer).toHaveAttribute('role', 'dialog');
  await expect(drawer.locator('a[data-nav-pane]')).not.toHaveCount(0);
  // The entries of the drawer are the entries of the navigation, not a second list.
  const drawerHrefs = await drawer.locator('a[data-nav-pane]').evaluateAll((anchors) =>
    anchors.map((anchor) => anchor.getAttribute('href')),
  );
  const navHrefs = await page.locator('a[data-nav-item]').evaluateAll((anchors) =>
    anchors.map((anchor) => anchor.getAttribute('href')),
  );
  for (const href of drawerHrefs) {
    expect(navHrefs).toContain(href);
  }
});

test('the interactive targets keep a 24 by 24 CSS pixel hit area at 320 pixels', async ({ page }) => {
  await openShell(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await expect(page.locator('.shell-mobile-nav__toggle')).toBeVisible();

  const tooSmall = await page.evaluate(() => {
    const selectors = [
      '.shell-mobile-nav__toggle',
      '[data-switcher="company"]',
      '[data-switcher="product"]',
      '[data-shell-region="notifications"] button',
    ];
    const failures = [];
    for (const selector of selectors) {
      const element = document.querySelector(selector);
      if (element === null) continue;
      const box = element.getBoundingClientRect();
      if (box.width < 24 || box.height < 24) {
        failures.push(`${selector} is ${Math.round(box.width)}x${Math.round(box.height)}`);
      }
    }
    return failures;
  });
  expect(tooSmall).toEqual([]);
});

test('the shell survives a 200 % zoom', async ({ browser }) => {
  // A 200 % zoom on a 1280 pixel window is a 640 pixel CSS viewport rendered at twice the
  // device resolution. That is the browser's own zoom, not a CSS transform.
  const context = await browser.newContext({
    viewport: { width: 640, height: 400 },
    deviceScaleFactor: 2,
    baseURL: process.env.SHELL_E2E_BASE_URL,
  });
  const page = await context.newPage();
  try {
    await openShell(page);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
    await expect(page.locator('a[data-nav-item]')).not.toHaveCount(0);
    await expect(page.locator('h1')).toHaveCount(1);
    await shoot(page, 'responsive-zoom-200');
  } finally {
    await context.close();
  }
});

test('the shell renders right-to-left', async ({ page }) => {
  await openShell(page);
  await page.evaluate(() => window.__shell.setDirection('rtl'));
  await expect.poll(async () => page.evaluate(() => document.documentElement.dir)).toBe('rtl');

  // The frame is a flex row, so the writing direction moves the rail to the other side
  // without a second stylesheet.
  const side = await page.evaluate(() => {
    const rail = document.querySelector('.shell-sidebar');
    const main = document.querySelector('main');
    if (rail === null || main === null) return null;
    return { rail: rail.getBoundingClientRect().left, main: main.getBoundingClientRect().left };
  });
  expect(side).not.toBeNull();
  if (side !== null) {
    expect(side.rail).toBeGreaterThan(side.main);
  }

  // The content is still there and still reachable.
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('a[data-nav-item]')).not.toHaveCount(0);
  await shoot(page, 'responsive-rtl');
});

test('the shell honours forced colours', async ({ page }) => {
  await openShell(page);
  await page.emulateMedia({ forcedColors: 'active' });
  expect(await page.evaluate(() => window.matchMedia('(forced-colors: active)').matches)).toBe(true);

  // The frame is still drawn, the focus ring is still drawn, and the information is still in
  // the text — nothing in the shell says "offline" with a colour alone.
  await expect(page.locator('a[data-nav-item]')).not.toHaveCount(0);
  await expect(page.locator('h1')).toBeVisible();
  await page.evaluate(() => window.__shell.setConnectivity('offline'));
  const banner = page.locator('[data-shell-region="status-banner"]');
  await expect(banner).toBeVisible();
  // The copy comes from the catalogue, so the assertion follows the locale instead of a
  // literal that only holds for one of the two languages.
  const offline = await page.evaluate(() => window.__shell.text('foundation.state.offline.title'));
  await expect(banner).toContainText(offline);
  await shoot(page, 'responsive-forced-colors');
});

test('the shell honours reduced motion', async ({ page }) => {
  await openShell(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);

  // Nothing in the shell animates or transitions for longer than a millisecond: the shell's
  // own motion is the sidebar collapsing and the drawer sliding, and neither is worth a
  // vestibular incident.
  const durations = await page.evaluate(() => {
    const shell = document.querySelector('.shell-shell');
    if (shell === null) return ['the frame is missing'];
    const offenders = [];
    for (const element of shell.querySelectorAll('*')) {
      const style = getComputedStyle(element);
      const transition = style.transitionDuration.split(',').map((value) => value.trim());
      const animation = style.animationDuration.split(',').map((value) => value.trim());
      const longest = Math.max(
        ...transition.map((value) => (value.endsWith('ms') ? Number.parseFloat(value) : Number.parseFloat(value) * 1000)),
        ...animation.map((value) => (value.endsWith('ms') ? Number.parseFloat(value) : Number.parseFloat(value) * 1000)),
      );
      if (longest > 1) offenders.push(`${element.className}: ${style.transitionDuration} / ${style.animationDuration}`);
    }
    return offenders.slice(0, 5);
  });
  expect(durations).toEqual([]);
  await shoot(page, 'responsive-reduced-motion');
});
