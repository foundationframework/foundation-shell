// PLT-W1-62 — the components of the shell, driven in a real browser.
//
// The contract (docs/shell/CONTRACT.md) names the behaviour every component owes the actor:
// §3.9 the error boundary, §4.9 the module frame, §6.9 the notification bell, §7.9 the
// account menu and §8.9 the global search. The package's own suite renders them in jsdom;
// this run drives them in Chromium, where the open state, the keyboard, the focus and the
// names a screen reader reads are the truth.

import { expect, test } from '../../../../tests/shell/browser/pw.mjs';
import { openShell, readState, shoot } from '../../../../tests/shell/browser/spec-helpers.mjs';

const BELL = '.shell-notifications__bell';
const BELL_PANEL = '.shell-notifications__panel';
const ACCOUNT = '.shell-user-menu__trigger';
const ACCOUNT_PANEL = '.shell-user-menu__panel';
const SEARCH = '.shell-global-search';

/** The id the bell's count lives under: the panel's id plus "-count". */
async function countId(page) {
  const panelId = await page.locator(BELL).getAttribute('aria-controls');
  return `#${panelId}-count`;
}

test.beforeEach(async ({ page }) => {
  await openShell(page);
});

// ---------------------------------------------------------------------------------------
// The notification bell (contract §6.9).
// ---------------------------------------------------------------------------------------

test('the bell opens the panel and closes it again', async ({ page }) => {
  await expect(page.locator(BELL)).toHaveAttribute('aria-expanded', 'false');
  await page.locator(BELL).click();
  await expect(page.locator(BELL)).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator(BELL_PANEL)).toBeVisible();

  await page.locator(BELL).click();
  await expect(page.locator(BELL)).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator(BELL_PANEL)).toBeHidden();
});

test('Escape closes the bell and the focus returns to the bell', async ({ page }) => {
  await page.locator(BELL).click();
  await expect(page.locator(BELL_PANEL)).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.locator(BELL_PANEL)).toBeHidden();
  await expect(page.locator(BELL)).toBeFocused();
  await expect(page.locator(BELL)).toHaveAttribute('aria-expanded', 'false');
});

test('the bell tells the product when it opens and when it closes', async ({ page }) => {
  const before = await readState(page);
  await page.locator(BELL).click();
  await expect.poll(async () => (await readState(page)).bellOpens).toBe(before.bellOpens + 1);

  await page.keyboard.press('Escape');
  await expect.poll(async () => (await readState(page)).bellCloses).toBe(before.bellCloses + 1);
});

test('the unread badge shows the count and collapses above the limit', async ({ page }) => {
  const badge = page.locator(await countId(page));
  await expect(badge).toHaveText('2');

  await page.evaluate(() => window.__shell.setUnread(150));
  await expect(badge).toHaveText('99+');
});

test('the badge is gone when nothing is unread', async ({ page }) => {
  await page.evaluate(() => window.__shell.setUnread(0));
  await expect(page.locator(await countId(page))).toHaveCount(0);
});

test('the panel is a dialog that carries the notifications name', async ({ page }) => {
  const panel = page.locator(BELL_PANEL);
  await expect(panel).toHaveAttribute('role', 'dialog');
  const name = await page.evaluate(() => window.__shell.text('foundation.feedback.notifications'));
  await expect(panel).toHaveAttribute('aria-label', name);
});

test('marking all as read clears the badge', async ({ page }) => {
  await page.locator(BELL).click();
  const markAll = page.locator('.shell-notifications__mark-all');
  await expect(markAll).toBeVisible();

  await markAll.click();
  await expect(page.locator(await countId(page))).toHaveCount(0);
  await expect.poll(async () => (await readState(page)).unread).toBe(0);
});

test('an empty inbox says that it is empty', async ({ page }) => {
  await page.evaluate(() => window.__shell.setInbox('empty'));
  await page.locator(BELL).click();

  const empty = page.locator('.shell-notifications__empty');
  await expect(empty).toBeVisible();
  const expected = await page.evaluate(() => window.__shell.text('foundation.state.empty.title'));
  await expect(empty).toHaveText(expected);
  // An empty inbox has nothing to mark as read.
  await expect(page.locator('.shell-notifications__mark-all')).toHaveCount(0);
});

test('an inbox that is still loading does not claim to be empty', async ({ page }) => {
  await page.evaluate(() => window.__shell.setInbox('loading'));
  await page.locator(BELL).click();

  const loading = page.locator('.shell-notifications__loading');
  await expect(loading).toBeVisible();
  const expected = await page.evaluate(() => window.__shell.text('foundation.state.loading.title'));
  await expect(loading).toHaveText(expected);
  await expect(page.locator('.shell-notifications__empty')).toHaveCount(0);
});

// ---------------------------------------------------------------------------------------
// The account menu (contract §7.9).
// ---------------------------------------------------------------------------------------

test('the account menu opens and closes on its trigger', async ({ page }) => {
  await expect(page.locator(ACCOUNT)).toHaveAttribute('aria-expanded', 'false');
  await page.locator(ACCOUNT).click();
  await expect(page.locator(ACCOUNT)).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator(ACCOUNT_PANEL)).toBeVisible();

  await page.locator(ACCOUNT).click();
  await expect(page.locator(ACCOUNT)).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator(ACCOUNT_PANEL)).toBeHidden();
});

test('the account menu opens with the keyboard and the focus enters the panel', async ({ page }) => {
  await page.locator(ACCOUNT).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator(ACCOUNT_PANEL)).toBeVisible();

  // The focus is inside the panel, on the first menu row — not still on the trigger.
  const inside = await page.evaluate(() =>
    document.querySelector('.shell-user-menu__panel')?.contains(document.activeElement) ?? false,
  );
  expect(inside).toBe(true);
});

test('Escape closes the account menu and the focus returns to the trigger', async ({ page }) => {
  await page.locator(ACCOUNT).click();
  await expect(page.locator(ACCOUNT_PANEL)).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.locator(ACCOUNT_PANEL)).toBeHidden();
  await expect(page.locator(ACCOUNT)).toBeFocused();
});

test('the account menu tells the product when it opens and when it closes', async ({ page }) => {
  const before = await readState(page);
  await page.locator(ACCOUNT).click();
  await expect.poll(async () => (await readState(page)).menuOpens).toBe(before.menuOpens + 1);

  await page.keyboard.press('Escape');
  await expect.poll(async () => (await readState(page)).menuCloses).toBe(before.menuCloses + 1);
});

test('the account menu is a menu that carries the account name', async ({ page }) => {
  const panel = page.locator(ACCOUNT_PANEL);
  await expect(panel).toHaveAttribute('role', 'menu');
  const name = await page.evaluate(() => window.__shell.text('foundation.navigation.account_menu'));
  await expect(panel).toHaveAttribute('aria-label', name);
});

test('the actor is named in the trigger and in the panel', async ({ page }) => {
  const actor = await page.evaluate(() => window.__shell.state().companyName);
  expect(actor).toBeTruthy();

  const actorName = await page.locator('.shell-user-menu__actor-name').textContent();
  await page.locator(ACCOUNT).click();
  await expect(page.locator('.shell-user-menu__actor-name')).toHaveText(actorName ?? '');
  await expect(page.locator(ACCOUNT)).toContainText(actorName ?? '');
});

test('the trigger is named for the account, the visible name is the actor', async ({ page }) => {
  const label = await page.evaluate(() => window.__shell.text('foundation.navigation.account_menu'));
  await expect(page.locator(ACCOUNT)).toHaveAttribute('aria-label', label);
  // The name a screen reader reads is the account menu; the name on the glass is the actor.
  await expect(page.locator('.shell-user-menu__name')).toBeVisible();
});

// ---------------------------------------------------------------------------------------
// The global search (contract §8.9).
// ---------------------------------------------------------------------------------------

test('the search trigger is named for the search', async ({ page }) => {
  const label = await page.evaluate(() => window.__shell.text('foundation.navigation.search'));
  const trigger = page.locator(SEARCH);
  await expect(trigger).toHaveAttribute('aria-label', label);
  await expect(trigger).toHaveAttribute('title', label);
});

test('the search trigger declares its chord for the screen reader', async ({ page }) => {
  const shortcuts = await page.locator(SEARCH).getAttribute('aria-keyshortcuts');
  expect(shortcuts).toContain('Control+K');
  expect(shortcuts).toContain('Meta+K');
});

test('the search trigger shows the key of the platform it runs on', async ({ page }) => {
  const hint = page.locator('.shell-global-search__chord');
  await expect(hint).toBeVisible();
  const shown = (await hint.textContent())?.trim() ?? '';

  const isMac = await page.evaluate(() => /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent));
  // The glyph has to be the key the actor has to press: ⌘ on a Mac, Ctrl everywhere else.
  expect(shown).toBe(isMac ? '⌘+K' : 'Ctrl+K');
  await shoot(page, 'components-search-trigger');
});

test('the search trigger opens the command palette', async ({ page }) => {
  const before = await readState(page);
  await page.locator(SEARCH).click();

  await expect.poll(async () => (await readState(page)).searchOpens).toBe(before.searchOpens + 1);
  await expect(page.locator('#shell-palette')).toBeVisible();
});

// ---------------------------------------------------------------------------------------
// The error boundary and the module frame (contract §3.9 and §4.9).
// ---------------------------------------------------------------------------------------

test('a module that fails to render shows an alert and offers the retry', async ({ page }) => {
  await page.evaluate(() => window.__shell.setFrameError(true));

  const fallback = page.locator('[data-shell-region="frame-error"]');
  await expect(fallback).toBeVisible();
  await expect(fallback).toHaveAttribute('role', 'alert');

  const retry = page.locator('.shell-error-boundary__retry');
  await expect(retry).toBeVisible();
  const expected = await page.evaluate(() => window.__shell.text('foundation.action.retry'));
  await expect(retry).toHaveText(expected);
});

test('the retry brings the module back', async ({ page }) => {
  await page.evaluate(() => window.__shell.setFrameError(true));
  const retry = page.locator('.shell-error-boundary__retry');
  await expect(retry).toBeVisible();

  await retry.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-shell-region="frame-error"]')).toHaveCount(0);
  await expect(page.locator('[data-harness-region="content"]')).toBeVisible();
  await expect.poll(async () => (await readState(page)).frameRetries).toBe(1);
});

test('the retry also works with the space bar', async ({ page }) => {
  await page.evaluate(() => window.__shell.setFrameError(true));
  const retry = page.locator('.shell-error-boundary__retry');
  await expect(retry).toBeVisible();

  await retry.focus();
  await page.keyboard.press('Space');
  await expect(page.locator('[data-harness-region="content"]')).toBeVisible();
});

test('a module whose chunk is still arriving announces that it is loading', async ({ page }) => {
  await page.evaluate(() => window.__shell.setModuleMode('loading'));

  const loading = page.locator('.shell-module-frame__loading');
  await expect(loading).toBeVisible();
  await expect(loading).toHaveAttribute('role', 'status');
  await expect(loading).toHaveAttribute('aria-live', 'polite');
  const expected = await page.evaluate(() => window.__shell.text('foundation.state.loading.title'));
  await expect(loading).toHaveAttribute('aria-label', expected);
});
