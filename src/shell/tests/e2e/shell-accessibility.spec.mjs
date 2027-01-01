// PLT-W1-62 — the accessibility of the shell.
//
// The run uses the real engine (axe-core) against the real document, in every state the shell
// can be in, and it asserts the three things a screen-reader user needs from a frame: the
// landmarks and the headings, the names and the relationships of the controls, and a focus
// order that can be walked and a focus that comes back where it was.

import { expect, test } from '../../../../tests/shell/browser/pw.mjs';
import {
  KNOWN_FINDINGS,
  focusStops,
  openShell,
  runAxe,
  shoot,
  unexpectedFindings,
} from '../../../../tests/shell/browser/spec-helpers.mjs';

/** The states the shell can be in. Each one has to be free of blocking findings. */
const STATES = [
  {
    name: 'default',
    enter: async () => {},
  },
  {
    name: 'company-switcher',
    enter: async (page) => {
      const trigger = page.locator('[data-switcher="company"]');
      await trigger.click();
      // The menu the trigger controls — the frame has two switchers, each with a menu.
      await expect(page.locator(`#${await trigger.getAttribute('aria-controls')}`)).toBeVisible();
    },
  },
  {
    name: 'product-switcher',
    enter: async (page) => {
      const trigger = page.locator('[data-switcher="product"]');
      await trigger.click();
      await expect(page.locator(`#${await trigger.getAttribute('aria-controls')}`)).toBeVisible();
    },
  },
  {
    name: 'notifications',
    enter: async (page) => {
      await page.locator('.shell-notifications__bell').click();
      await expect(page.locator('.shell-notifications__panel')).toBeVisible();
    },
  },
  {
    name: 'help-dialog',
    enter: async (page) => {
      await page.keyboard.press('Control+Shift+?');
      await expect(page.locator('#shell-help')).toBeVisible();
    },
  },
  {
    name: 'session-expired',
    enter: async (page) => {
      await page.evaluate(() => window.__shell.expireSession());
      await expect(page.locator('[data-shell-region="session-expired"] [role="dialog"]')).toBeVisible();
    },
  },
  {
    name: 'offline-banner',
    enter: async (page) => {
      await page.evaluate(() => window.__shell.setConnectivity('offline'));
      await expect(page.locator('[data-shell-region="status-banner"]')).toBeVisible();
    },
  },
  {
    name: 'narrow-viewport',
    enter: async (page) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await expect(page.locator('.shell-mobile-nav__toggle')).toBeVisible();
    },
  },
  {
    name: 'account-menu',
    enter: async (page) => {
      await page.locator('.shell-user-menu__trigger').click();
      await expect(page.locator('.shell-user-menu__panel')).toBeVisible();
    },
  },
  {
    name: 'notifications-empty',
    enter: async (page) => {
      await page.evaluate(() => window.__shell.setInbox('empty'));
      await page.locator('.shell-notifications__bell').click();
      await expect(page.locator('.shell-notifications__panel')).toBeVisible();
    },
  },
  {
    name: 'notifications-loading',
    enter: async (page) => {
      await page.evaluate(() => window.__shell.setInbox('loading'));
      await page.locator('.shell-notifications__bell').click();
      await expect(page.locator('.shell-notifications__panel')).toBeVisible();
    },
  },
  {
    name: 'module-loading',
    enter: async (page) => {
      await page.evaluate(() => window.__shell.setModuleMode('loading'));
      await expect(page.locator('.shell-module-frame__loading')).toBeVisible();
    },
  },
  {
    name: 'session-busy',
    enter: async (page) => {
      // The session is being re-authenticated: the only way out of the modal is disabled and
      // says that it is working. This is the shell's own disabled and busy state.
      await page.evaluate(() => window.__shell.expireSession());
      await page.evaluate(() => window.__shell.setSessionBusy(true));
      await expect(page.locator('[data-shell-region="session-expired"] [role="dialog"]')).toBeVisible();
      await expect(page.locator('.shell-session-expired__reauth')).toBeDisabled();
    },
  },
  {
    name: 'search-invalid',
    enter: async (page) => {
      // The product rejected the query: the field says so and the reason is bound to it.
      await page.evaluate(() => window.__shell.setSearchInvalid(true));
      await page.evaluate(() => window.__shell.openPalette());
      await expect(page.locator('#shell-palette')).toBeVisible();
      await expect(page.locator('#shell-palette input')).toHaveAttribute('aria-invalid', 'true');
    },
  },
  {
    name: 'breadcrumbs-collapsed',
    enter: async (page) => {
      // A trail deep enough to be collapsed: the current crumb is the one that is marked.
      await page.evaluate(() => window.__shell.setDeepBreadcrumbs(true));
      await expect(page.locator('nav.shell-breadcrumbs')).toBeVisible();
      await expect(page.locator('.shell-breadcrumbs__expand')).toBeVisible();
    },
  },
  {
    name: 'forced-colors',
    enter: async (page) => {
      // The high-contrast mode of the operating system: the shell must still be readable
      // when the colours of the design system are replaced.
      await page.emulateMedia({ forcedColors: 'active' });
    },
  },
  {
    name: 'reduced-motion',
    enter: async (page) => {
      // The actor asked for less movement: the shell must not insist on it.
      await page.emulateMedia({ reducedMotion: 'reduce' });
    },
  },
  {
    name: 'module-error',
    enter: async (page) => {
      await page.evaluate(() => window.__shell.setFrameError(true));
      await expect(page.locator('[data-shell-region="frame-error"]')).toBeVisible();
    },
  },
];

for (const state of STATES) {
  test(`the shell has no serious or critical accessibility finding: ${state.name}`, async ({ page }) => {
    await openShell(page);
    await state.enter(page);
    const violations = await runAxe(page);
    expect(unexpectedFindings(violations)).toEqual([]);
    await shoot(page, `a11y-${state.name}`);
  });
}

test('the known findings are still real, so the allowlist cannot go stale', async ({ page }) => {
  for (const known of KNOWN_FINDINGS) {
    await openShell(page);
    const state = STATES.find((entry) => entry.name === known.state);
    expect(state, `the known finding "${known.id}" names the state "${known.state}", which does not exist`).toBeTruthy();
    await state.enter(page);
    const ids = (await runAxe(page)).map((violation) => violation.id);
    expect(
      ids,
      `the known finding "${known.id}" (${known.owner}, ${known.request}) is gone — remove it from the allowlist`,
    ).toContain(known.id);
  }
});

test('the frame exposes the landmarks and the heading a screen reader navigates by', async ({ page }) => {
  await openShell(page);

  await expect(page.locator('header[role="banner"]')).toHaveCount(1);
  await expect(page.locator('main')).toHaveCount(1);
  await expect(page.locator('main[aria-label]')).toHaveCount(1);
  await expect(page.locator('nav[aria-label]').first()).toBeVisible();

  // Exactly one h1, and it is the page's title.
  await expect(page.locator('h1')).toHaveCount(1);
  // The expected text comes from the catalogue of the current locale, so the assertion
  // follows the language of the company instead of a literal of one of the two.
  const orders = await page.evaluate(() => window.__shell.text('nav.hq.orders'));
  await expect(page.locator('h1')).toHaveText(orders);
  // The page title names the page, not the application.
  await expect(page).toHaveTitle(new RegExp(orders.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('the controls carry the names and the relationships the contract names', async ({ page }) => {
  await openShell(page);

  // The company switcher: a menu button that owns the menu it opens.
  const company = page.locator('[data-switcher="company"]');
  await expect(company).toHaveAttribute('aria-haspopup', 'menu');
  await expect(company).toHaveAttribute('aria-expanded', 'false');
  const companyMenuId = await company.getAttribute('aria-controls');
  expect(companyMenuId).toBeTruthy();
  await expect(page.locator(`#${companyMenuId}`)).toHaveAttribute('role', 'menu');

  // The notification bell: a dialog trigger that owns its panel.
  const bell = page.locator('[data-shell-region="notifications"] .shell-notifications__bell');
  await expect(bell).toHaveAttribute('aria-haspopup', 'dialog');
  await expect(bell).toHaveAttribute('aria-expanded', 'false');
  const panelId = await bell.getAttribute('aria-controls');
  await expect(page.locator(`#${panelId}`)).toHaveAttribute('role', 'dialog');

  // The current navigation entry and the current breadcrumb say so.
  await expect(page.locator('a[data-nav-item][aria-current="page"]')).toHaveCount(1);
  await expect(page.locator('nav.shell-breadcrumbs [aria-current="page"]')).toHaveCount(1);

  // The active navigation entry is the one of the current route.
  await expect(page.locator('a[data-nav-item][aria-current="page"]')).toHaveAttribute('href', '/hq/orders');
});

test('the shell never shows a raw catalogue key to the actor', async ({ page }) => {
  await openShell(page);

  // The states that carry the shell's own copy: the offline banner and the session modal.
  await page.evaluate(() => window.__shell.setConnectivity('offline'));
  await expect(page.locator('[data-shell-region="status-banner"]')).toBeVisible();
  await page.evaluate(() => window.__shell.expireSession());
  await expect(page.locator('[data-shell-region="session-expired"] [role="dialog"]')).toBeVisible();

  // A key that is not in the catalogue is rendered as the key itself. That is a bug in the
  // component that asks for it, and the actor is the one who sees it.
  const text = await page.evaluate(() => document.body.innerText);
  expect(text).not.toMatch(/foundation\.[a-zA-Z0-9_.]+/);
});

test('the focus order starts at the skip links and walks the frame', async ({ page }) => {
  await openShell(page);
  const stops = await focusStops(page, 8);

  // The first two stops are the skip links: a keyboard user must be able to jump past the
  // navigation before anything else.
  expect(stops[0].className).toContain('shell-skip-link');
  expect(stops[1].className).toContain('shell-skip-link');

  // The frame's controls are reachable in the order a reader expects them.
  const names = stops.map((stop) => stop.name);
  expect(names.some((name) => name.includes('Alpha Werk GmbH'))).toBe(true);
  expect(names.some((name) => name.includes('Ottili'))).toBe(true);
});

test('closing a menu returns the focus to the control that opened it', async ({ page }) => {
  await openShell(page);
  const trigger = page.locator('[data-switcher="company"]');
  await trigger.focus();
  await trigger.click();

  // The menu takes the focus: the first focusable inside it.
  await expect(page.locator('.shell-switcher__search-input')).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

test('the skip link moves the focus into the main landmark', async ({ page }) => {
  await openShell(page);
  const skip = page.locator('.shell-skip-link').first();
  await skip.focus();
  await page.keyboard.press('Enter');
  await expect.poll(async () => page.evaluate(() => document.activeElement?.tagName.toLowerCase() ?? '')).toBe('main');
});
