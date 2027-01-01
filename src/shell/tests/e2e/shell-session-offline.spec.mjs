// PLT-W1-62 — J3: the session-expired modal and the offline banner.
//
// Two failures a paying customer hits in the first week: the session dies in the middle of a
// task, and the platform host is unreachable. The browser run proves that the shell answers
// both the way a product must — a blocking, named modal with a single way out for the session,
// and a visible, dismissible banner for the outage, with the rest of the shell still usable.

import { expect, test } from '../../../../tests/shell/browser/pw.mjs';
import { openShell, readState, shoot } from '../../../../tests/shell/browser/spec-helpers.mjs';

const COMPANY_TRIGGER = '[data-switcher="company"]';

test.beforeEach(async ({ page }) => {
  await openShell(page);
});

test('a 401 on a data request opens the session-expired modal', async ({ page }) => {
  // The server really expires the session; the shell's next request really answers 401.
  await page.evaluate(() => window.__shell.expireServerSession());

  await page.locator('[data-harness-action="load-orders"]').click();

  const modal = page.locator('[data-shell-region="session-expired"] [role="dialog"]');
  await expect(modal).toBeVisible();
  await expect(modal).toHaveAttribute('role', 'dialog');
  await expect(modal).toHaveAttribute('aria-modal', 'true');
  await expect(modal).toHaveCount(1);

  // The modal names what happened and offers exactly one way out.
  const title = await page.evaluate(() => window.__shell.text('foundation.state.session_expired.title'));
  await expect(modal).toContainText(title);
  await expect(modal.locator('button')).toHaveCount(1);
  await expect(modal.locator('button')).toBeEnabled();

  // The body is said once. A modal that repeats its sentence reads as a stutter, and the
  // repetition is invisible to a reader who only hears the first paragraph.
  const body = await page.evaluate(() => window.__shell.text('foundation.state.session_expired.body'));
  const repetitions = await modal.evaluate((node, sentence) => node.innerText.split(sentence).length - 1, body);
  expect(repetitions).toBe(1);

  await expect.poll(async () => (await readState(page)).expired).toBe(true);
  await shoot(page, 'j3-session-expired');
});

test('the session-expired modal sends the actor to the login page', async ({ page }) => {
  await page.evaluate(() => window.__shell.expireServerSession());
  await page.locator('[data-harness-action="load-orders"]').click();
  const modal = page.locator('[data-shell-region="session-expired"] [role="dialog"]');
  await expect(modal).toBeVisible();

  await modal.locator('button').click();

  await page.waitForURL(/\/login\?returnTo=/);
  expect(page.url()).toContain('/login?returnTo=');
  await expect(page.locator('[data-harness-region="login"]')).toBeVisible();
  await expect(page.locator('h1')).toHaveCount(1);
});

test('an unreachable platform host shows the offline banner and the shell stays usable', async ({ page }) => {
  // The host is really gone: the connection is destroyed, so the probe fails at the network
  // level rather than receiving a polite status code.
  await page.evaluate(() => window.__shell.setPlatformOutage(true));
  const outcome = await page.evaluate(() => window.__shell.probePlatform());
  expect(outcome).toBe('offline');

  const banner = page.locator('[data-shell-region="status-banner"]');
  await expect(banner).toBeVisible();
  const offline = await page.evaluate(() => window.__shell.text('foundation.state.offline.title'));
  await expect(banner).toContainText(offline);
  await expect.poll(async () => (await readState(page)).connectivity).toBe('offline');

  // The shell degrades, it does not collapse: the navigation, the page and the switcher are
  // still there and still operable.
  await expect(page.locator('a[data-nav-item]')).not.toHaveCount(0);
  await expect(page.locator('[data-shell-region="page-list"]')).toBeVisible();
  await expect(page.locator(COMPANY_TRIGGER)).toBeVisible();
  await shoot(page, 'j3-offline-banner');
});

test('the offline banner clears once the host answers again', async ({ page }) => {
  await page.evaluate(() => window.__shell.setPlatformOutage(true));
  await page.evaluate(() => window.__shell.probePlatform());
  const banner = page.locator('[data-shell-region="status-banner"]');
  await expect(banner).toBeVisible();

  await page.evaluate(() => window.__shell.setPlatformOutage(false));
  const outcome = await page.evaluate(() => window.__shell.probePlatform());
  expect(outcome).toBe('online');
  await expect(banner).toHaveCount(0);
  await expect.poll(async () => (await readState(page)).connectivity).toBe('online');
});

test('the actor can dismiss the offline banner', async ({ page }) => {
  await page.evaluate(() => window.__shell.setPlatformOutage(true));
  await page.evaluate(() => window.__shell.probePlatform());
  const banner = page.locator('[data-shell-region="status-banner"]');
  await expect(banner).toBeVisible();

  // Exactly one dismiss control, and it works. Two of them — one of them dead — is the
  // state this run found: the design system's `Banner` renders a dismiss button without a
  // handler, and the shell rendered a second one next to it.
  const dismiss = banner.locator('[data-ottili-action="dismiss"]');
  await expect(dismiss).toHaveCount(1);
  await dismiss.click();
  await expect(banner).toHaveCount(0);
});
