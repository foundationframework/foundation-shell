// PLT-W1-62 — J4: the keyboard-shortcut framework.
//
// The framework owns the chord→action map and nothing else. The browser run proves that the
// chords are registered, that the help dialog lists exactly the chords that are registered,
// that a chord fires on every page template (the provider wraps the whole app, not a page),
// and that a chord does not steal the key from a field the actor is typing into.

import { expect, test } from '../../../../tests/shell/browser/pw.mjs';
import { openShell, readState, shoot } from '../../../../tests/shell/browser/spec-helpers.mjs';

const HELP_DIALOG = '#shell-help';
const PALETTE_DIALOG = '#shell-palette';

/** Every page template the shell ships, with the route the harness renders it on. */
const TEMPLATES = [
  { variant: 'list', route: '/hq/orders' },
  { variant: 'detail', route: '/hq/customers' },
  { variant: 'form', route: '/hq/orders/form' },
  { variant: 'dashboard', route: '/ld3/research' },
  { variant: 'settings', route: '/console' },
  { variant: 'blank', route: '/hq/orders/blank' },
];

test.beforeEach(async ({ page }) => {
  await openShell(page);
});

test('the framework registers the product chords and the hook-registered chord', async ({ page }) => {
  const shortcuts = await page.evaluate(() => window.__shell.shortcuts());
  const keys = shortcuts.map((shortcut) => shortcut.keys);
  expect(keys).toContain('Mod+K');
  expect(keys).toContain('Mod+?');
  expect(keys).toContain('Mod+Shift+P');
  // The chord a component registered through the render-time hook is in the registry too.
  expect(keys).toContain('Mod+Alt+S');
});

test('the help dialog lists every registered chord', async ({ page }) => {
  await page.keyboard.press('Control+Shift+?');
  const dialog = page.locator(HELP_DIALOG);
  await expect(dialog).toBeVisible();

  const list = dialog.locator('.ottili-help__shortcuts');
  await expect(list).toBeVisible();
  await expect(list.locator('dt')).toHaveCount(4);
  await expect(list.locator('dt').filter({ hasText: 'Ctrl+K' })).toHaveCount(1);
  await expect(list.locator('dt').filter({ hasText: 'Ctrl+?' })).toHaveCount(1);
  await expect(list.locator('dt').filter({ hasText: 'Ctrl+Alt+S' })).toHaveCount(1);
  // Every chord has a name next to it: a key without a label is not discoverable.
  await expect(list.locator('dd')).toHaveCount(4);
  await shoot(page, 'j4-help-dialog');
});

test('a chord fires on every page template', async ({ page }) => {
  for (const template of TEMPLATES) {
    await page.evaluate((route) => window.__shell.setRoute(route), template.route);
    await expect
      .poll(async () => (await readState(page)).route)
      .toBe(template.route);
    await expect(page.locator(`[data-page-variant="${template.variant}"]`)).toBeVisible();

    await page.keyboard.press('Control+Shift+?');
    await expect(page.locator(HELP_DIALOG)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator(HELP_DIALOG)).toBeHidden();
  }
});

test('a chord does not fire while the actor is typing', async ({ page }) => {
  await page.locator('[data-switcher="company"]').click();
  const search = page.locator('.shell-switcher__search-input');
  await expect(search).toBeVisible();
  await search.focus();

  await page.keyboard.press('Control+k');
  await expect(page.locator(PALETTE_DIALOG)).toBeHidden();
  expect(await page.evaluate(() => window.__shell.state().paletteOpen)).toBe(false);
});

test('a chord does not fire while a modal dialog is open', async ({ page }) => {
  // The help dialog is a modal: while it is open it owns the keyboard, and the palette must not
  // open underneath it. The check is the document's, not the focus': a modal that took the focus
  // away still owns the keys, so the focus is moved out of the dialog on purpose — a rule that
 // only looked at the focused element would let the palette open here.
  await page.keyboard.press('Control+Shift+?');
  await expect(page.locator(HELP_DIALOG)).toBeVisible();

  await page.evaluate(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
  });
  await page.keyboard.press('Control+k');
  await expect(page.locator(PALETTE_DIALOG)).toBeHidden();
  expect(await page.evaluate(() => window.__shell.state().paletteOpen)).toBe(false);
});

test('a chord registered through the hook fires its action', async ({ page }) => {
  const before = (await readState(page)).probeFires;
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Control+Alt+s');
  await expect.poll(async () => (await readState(page)).probeFires).toBe(before + 1);
});

test('a hook-registered chord leaves the registry when its component unmounts', async ({ page }) => {
  let keys = await page.evaluate(() => window.__shell.shortcuts().map((shortcut) => shortcut.keys));
  expect(keys).toContain('Mod+Alt+S');

  await page.evaluate(() => window.__shell.setProbeMounted(false));
  await expect
    .poll(async () => (await page.evaluate(() => window.__shell.shortcuts().map((s) => s.keys))).includes('Mod+Alt+S'))
    .toBe(false);
});
