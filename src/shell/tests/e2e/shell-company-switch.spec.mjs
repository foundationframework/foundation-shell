// PLT-W1-62 — J2: the company switcher.
//
// The switcher is the shell's most security-relevant control: it decides which tenant's data
// the actor is looking at. The browser run therefore proves three things — that the switcher
// shows exactly the companies the actor may see, that a company the actor is not a member of
// cannot be selected at all, and that a switch re-propagates the company's locale, theme and
// capabilities into the running document without a reload.

import { expect, test } from '../../../../tests/shell/browser/pw.mjs';
import { openShell, readState, shoot } from '../../../../tests/shell/browser/spec-helpers.mjs';

const COMPANY_TRIGGER = '[data-switcher="company"]';

async function openSwitcher(page) {
  const trigger = page.locator(COMPANY_TRIGGER);
  await trigger.click();
  const menu = page.locator(`#${await trigger.getAttribute('aria-controls')}`);
  await expect(menu).toBeVisible();
  return menu;
}

test.beforeEach(async ({ page }) => {
  await openShell(page);
});

test('the switcher offers every company the actor may see', async ({ page }) => {
  const menu = await openSwitcher(page);
  const rows = menu.locator('[role="menuitem"]');
  await expect(rows).toHaveCount(3);
  await expect(rows.filter({ hasText: 'Alpha Werk GmbH' })).toHaveCount(1);
  await expect(rows.filter({ hasText: 'Beta Handel AG' })).toHaveCount(1);
  await expect(rows.filter({ hasText: 'Gamma Logistik KG' })).toHaveCount(1);
  await shoot(page, 'j2-company-switcher-open');
});

test('a company the actor is not a member of is disabled and cannot be selected', async ({ page }) => {
  const menu = await openSwitcher(page);
  const foreign = menu.locator('[role="menuitem"]').filter({ hasText: 'Gamma Logistik KG' });

  // `aria-disabled`, not `disabled`: a screen-reader user has to be able to reach the row and
  // hear why it cannot be used. A `disabled` button would be skipped by the keyboard.
  await expect(foreign).toHaveAttribute('aria-disabled', 'true');
  const reasonId = await foreign.getAttribute('aria-describedby');
  expect(reasonId).toBeTruthy();
  await expect(page.locator(`#${reasonId}`)).toHaveCount(1);

  // The click is dispatched on the row itself, so what is measured is the shell's refusal and
  // not the layout. A real pointer click cannot reach the row today: the topbar clips the
  // dropdown to the topbar's own height, so the click lands on the page behind it (the
  // cross-job request CJ-0009 in `docs/gaps/PLT-W1-62.md`). A dispatched click is the honest
  // way to put the shell's own guard to the test: the row is `aria-disabled`, not
  // `disabled`, so the browser still delivers the event and the shell is the one that has to
  // refuse it.
  await foreign.evaluate((row) => {
    row.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  });
  await expect
    .poll(async () => (await readState(page)).companyId)
    .toBe('co_alpha');

  // The row says so and stays reachable, so a screen reader can tell the actor why.
  await expect(foreign).toHaveAttribute('aria-disabled', 'true');
  await expect(foreign).toBeVisible();
});

test('the same click on a company the actor may enter does switch to it', async ({ page }) => {
  // The control for the test above: the very same dispatched click reaches the shell, and the
  // shell does switch. Without this the refusal above would prove nothing — a click that
  // never arrives would keep the company just as well.
  const menu = await openSwitcher(page);
  const beta = menu.locator('[role="menuitem"]').filter({ hasText: 'Beta Handel AG' });
  await beta.evaluate((row) => {
    row.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  });
  await expect.poll(async () => (await readState(page)).companyId).toBe('co_beta');
});

test('a switch re-propagates the locale, the theme and the capabilities without a reload', async ({ page }) => {
  // A marker on the window object survives a re-render but not a document load: it is how the
  // run proves that the switch did not navigate.
  await page.evaluate(() => {
    window.__noReload = 'kept';
  });
  const themeBefore = await page.evaluate(
    () => document.querySelector('style')?.textContent ?? '',
  );
  const localeBefore = await page.evaluate(() => document.documentElement.lang);
  expect(localeBefore).toBe('de');

  // The row is activated with the keyboard. That is a real user path, and it is the path
  // that works: the keyboard reaches a row that the clipped dropdown hides from the pointer
  // (cross-job request CJ-0009).
  const menu = await openSwitcher(page);
  const beta = menu.locator('[role="menuitem"]').filter({ hasText: 'Beta Handel AG' });
  await beta.focus();
  await expect(beta).toBeFocused();
  await page.keyboard.press('Enter');

  await expect.poll(async () => (await readState(page)).companyId).toBe('co_beta');

  // The locale travelled: the catalogue is the English one and the document says so.
  const state = await readState(page);
  expect(state.locale).toBe('en');
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');
  await expect(page.locator('nav.shell-breadcrumbs [aria-current="page"]')).toContainText('Orders');

  // The capabilities travelled: the second company has the console product and not the LD3
  // one, so the navigation and the product switcher are the new company's, not the old one's.
  expect(state.navIds).toContain('nav.console');
  expect(state.navIds).not.toContain('nav.ld3');
  expect(state.productIds).toEqual(['hq', 'console']);

  // The theme travelled: the resolved theme of the second company is a different one, and the
  // style element carries it.
  const themeAfter = await page.evaluate(() => document.querySelector('style')?.textContent ?? '');
  expect(themeAfter).not.toBe(themeBefore);
  expect(state.density).toBe('compact');

  // And the document was never reloaded.
  expect(await page.evaluate(() => window.__noReload)).toBe('kept');
  await shoot(page, 'j2-company-switched');
});
