// PLT-W1-62 — J1: the navigation reflects the gateway bootstrap.
//
// The gateway resolves the navigation for the current company and drops an entry the actor
// may not open. The shell draws what it is handed — it never filters on its own — so the
// browser run proves that the resolved list reaches the DOM, that a product the actor may not
// enter is genuinely absent (not hidden, not disabled) and that the trail, the product
// switcher and the narrow-viewport navigation agree with it.

import { expect, test } from '../../../../tests/shell/browser/pw.mjs';

const NAV_ITEM = 'a[data-nav-item]';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__shell !== undefined);
});

test('the sidebar draws exactly the entries the gateway resolved', async ({ page }) => {
  const items = page.locator(NAV_ITEM);
  await expect(items).toHaveCount(5);
  await expect(page.locator(NAV_ITEM).filter({ hasText: 'HQ' }).first()).toBeVisible();
  // The label comes from the catalogue of the current locale, so the assertion follows the
  // language of the company instead of a literal of one of the two.
  const orders = await page.evaluate(() => window.__shell.text('nav.hq.orders'));
  await expect(page.locator(NAV_ITEM).filter({ hasText: orders })).toHaveCount(1);
});

test('a product the actor may not enter is absent from the DOM, not hidden', async ({ page }) => {
  // The console product is not entitled for the first company. It must not exist in the
  // document at all: an entry that is rendered but disabled is an entry a screen reader
  // still reads out.
  const consoleEntry = await page.evaluate(() =>
    document.querySelector('a[data-nav-item][href="/console"]'),
  );
  expect(consoleEntry).toBeNull();

  // The query itself works: a permitted entry with the same shape is found.
  const hqEntry = await page.evaluate(() =>
    document.querySelector('a[data-nav-item][href="/hq/orders"]'),
  );
  expect(hqEntry).not.toBeNull();
});

test('the product switcher offers only the installed products', async ({ page }) => {
  const trigger = page.locator('[data-switcher="product"]');
  await expect(trigger).toBeVisible();
  await expect(trigger).toContainText('HQ');
  await trigger.click();
  // The menu is the element the trigger controls, not "the first menu on the page": the
  // company switcher and the account menu are menus as well.
  const menu = page.locator(`#${await trigger.getAttribute('aria-controls')}`);
  await expect(menu).toBeVisible();
  await expect(menu.locator('[role="menuitem"]')).toHaveCount(2);
  await expect(menu.locator('[role="menuitem"]').filter({ hasText: 'Console' })).toHaveCount(0);
});

test('the breadcrumb trail ends on the current page', async ({ page }) => {
  const trail = page.locator('nav.shell-breadcrumbs');
  await expect(trail).toBeVisible();
  await expect(trail.locator('[aria-current="page"]')).toHaveCount(1);
  const orders = await page.evaluate(() => window.__shell.text('nav.hq.orders'));
  await expect(trail.locator('[aria-current="page"]')).toContainText(orders);
});

test('the narrow viewport carries the same navigation', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const toggle = page.locator('.shell-mobile-nav__toggle');
  await expect(toggle).toBeVisible();
  await toggle.click();
  const entries = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.shell-mobile-nav__list a')).map((anchor) =>
      anchor.getAttribute('href'),
    ),
  );
  expect(entries).toContain('/hq/orders');
  expect(entries).not.toContain('/console');
});

test('the active entry is the one of the current route', async ({ page }) => {
  const active = page.locator(`${NAV_ITEM}[aria-current="page"]`);
  await expect(active).toHaveCount(1);
  await expect(active).toHaveAttribute('href', '/hq/orders');
});
