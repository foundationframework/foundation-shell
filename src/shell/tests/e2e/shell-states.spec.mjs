// PLT-W1-62 — the states of the shell, and what the actor can do in each of them.
//
// A frame is not one screen: it is the frame in a state. The states the shell owns are the
// ones its own components render — the inbox that is still loading, the inbox that is empty,
// the module that failed, the access that ended, the module that is still arriving and the
// action that succeeded. Every state has to be free of blocking accessibility findings, has to
// keep the frame's landmarks, and has to offer the actor a next action where one exists.
//
// What the shell does not own: the content state of a product page (a list that is empty, a
// record that is forbidden). Those belong to the product that renders the page, and this run
// says so rather than pretending otherwise.

import { expect, test } from '../../../../tests/shell/browser/pw.mjs';
import {
  KNOWN_RAW_KEYS,
  openShell,
  rawCatalogueKeys,
  readState,
  runAxe,
  shoot,
  unexpectedFindings,
} from '../../../../tests/shell/browser/spec-helpers.mjs';

const BELL = '.shell-notifications__bell';

/** Every state the shell owns, with the way into it and the way out of it. */
const STATES = [
  {
    name: 'loading',
    enter: async (page) => {
      await page.evaluate(() => window.__shell.setInbox('loading'));
      await page.locator(BELL).click();
    },
    // A wait state has no action to offer — it has to say that it waits.
    expects: async (page) => {
      await expect(page.locator('.shell-notifications__loading')).toBeVisible();
    },
  },
  {
    name: 'empty',
    enter: async (page) => {
      await page.evaluate(() => window.__shell.setInbox('empty'));
      await page.locator(BELL).click();
    },
    expects: async (page) => {
      await expect(page.locator('.shell-notifications__empty')).toBeVisible();
    },
  },
  {
    name: 'error',
    enter: async (page) => {
      await page.evaluate(() => window.__shell.setFrameError(true));
    },
    expects: async (page) => {
      // The next action of a failed module is the retry, and it is reachable by the keyboard.
      const retry = page.locator('.shell-error-boundary__retry');
      await expect(retry).toBeVisible();
      await retry.focus();
      await expect(retry).toBeFocused();
    },
  },
  {
    name: 'forbidden',
    enter: async (page) => {
      await page.evaluate(() => window.__shell.expireSession());
    },
    expects: async (page) => {
      // The access ended: the next action is to sign in again.
      const reauth = page.locator('.shell-session-expired__reauth');
      await expect(reauth).toBeVisible();
      await expect(reauth).toBeEnabled();
    },
  },
  {
    name: 'partial',
    enter: async (page) => {
      await page.evaluate(() => window.__shell.setModuleMode('loading'));
    },
    expects: async (page) => {
      // The page is there, the module is not: the frame says which part is still coming.
      await expect(page.locator('[data-harness-region="content"]')).toBeVisible();
      await expect(page.locator('.shell-module-frame__loading')).toBeVisible();
    },
  },
  {
    name: 'success',
    enter: async (page) => {
      await page.locator(BELL).click();
      await page.locator('.shell-notifications__mark-all').click();
    },
    expects: async (page) => {
      // The action succeeded: the badge is gone and the panel still announces its content.
      const panelId = await page.locator(BELL).getAttribute('aria-controls');
      await expect(page.locator(`#${panelId}-count`)).toHaveCount(0);
      await expect(page.locator('.shell-notifications__body')).toHaveAttribute('aria-live', 'polite');
    },
  },
];

test.beforeEach(async ({ page }) => {
  await openShell(page);
});

for (const state of STATES) {
  test(`the state "${state.name}" is free of blocking accessibility findings`, async ({ page }) => {
    await state.enter(page);
    const violations = await runAxe(page);
    expect(unexpectedFindings(violations)).toEqual([]);
    await shoot(page, `state-${state.name}`);
  });

  test(`the state "${state.name}" keeps the frame's landmarks and its single heading`, async ({ page }) => {
    await state.enter(page);

    await expect(page.locator('header[role="banner"]')).toHaveCount(1);
    await expect(page.locator('main')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveCount(1);
  });

  test(`the state "${state.name}" says what the actor has to do next`, async ({ page }) => {
    await state.enter(page);
    await state.expects(page);
  });
}

test('the shell never shows a raw catalogue key in any state', async ({ page }) => {
  for (const state of STATES) {
    await openShell(page);
    await state.enter(page);
    const text = await page.evaluate(() => document.body.innerText);
    expect(text, `the state "${state.name}" shows a raw catalogue key`).not.toMatch(
      /foundation\.[a-zA-Z0-9_.]+/,
    );
    // A name is read out by a screen reader even when it is not visible: the key of a
    // catalogue that does not know it is a defect the visible text cannot show.
    const named = await rawCatalogueKeys(page);
    const unexpected = named.filter(
      (key) => !KNOWN_RAW_KEYS.some((known) => known.key === key),
    );
    expect(
      unexpected,
      `the state "${state.name}" gives a landmark or a control a raw catalogue key: ${unexpected.join(', ')}`,
    ).toEqual([]);
  }
});

test('the known raw keys are still real, so the allowlist cannot go stale', async ({ page }) => {
  await openShell(page);
  const named = await rawCatalogueKeys(page);
  for (const known of KNOWN_RAW_KEYS) {
    expect(
      named,
      `the raw key "${known.key}" (${known.owner}, ${known.request}) is gone — remove it from the allowlist`,
    ).toContain(known.key);
  }
});

test('the session-expired state takes the focus into the dialog', async ({ page }) => {
  await page.evaluate(() => window.__shell.expireSession());
  await expect(page.locator('[data-shell-region="session-expired"] [role="dialog"]')).toBeVisible();

  // The focus is inside the dialog: a modal that leaves the focus behind it lets the actor
  // type into a page they can no longer see.
  const inside = await page.evaluate(() => {
    const dialog = document.querySelector('[data-shell-region="session-expired"] [role="dialog"]');
    return dialog?.contains(document.activeElement) ?? false;
  });
  expect(inside).toBe(true);
});

test('the focus returns where it was when the session-expired modal goes away', async ({ page }) => {
  const trigger = page.locator('.shell-user-menu__trigger');
  await trigger.focus();
  await page.evaluate(() => window.__shell.expireSession());
  await expect(page.locator('[data-shell-region="session-expired"] [role="dialog"]')).toBeVisible();

  await page.evaluate(() => window.__shell.clearExpired());
  await expect(page.locator('[data-shell-region="session-expired"]')).toHaveCount(0);
  await expect(trigger).toBeFocused();
});
test('the state the actor returns to is the state he came from', async ({ page }) => {
  // The offline banner is the state that comes and goes: it must not change what the actor
  // was doing.
  const before = await readState(page);
  await page.evaluate(() => window.__shell.setConnectivity('offline'));
  await expect(page.locator('[data-shell-region="status-banner"]')).toBeVisible();
  await page.evaluate(() => window.__shell.setConnectivity('online'));
  await expect(page.locator('[data-shell-region="status-banner"]')).toHaveCount(0);

  const after = await readState(page);
  expect(after.route).toBe(before.route);
  expect(after.companyId).toBe(before.companyId);
});
