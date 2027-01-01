'use client';
// @ottili/foundation-shell — subpath "./shell/inboxState"
//
// The state of the notification centre, as the shell reads it.
//
// The bell shows three things and nothing else: the data is still arriving, the data has
// arrived and it is empty, or the data has arrived and there is something to read. The rule
// that matters is the first one: an inbox that is still loading must never read as an empty
// inbox, or the actor concludes that there is nothing to read and stops looking.
//
// The rule is pure and lives here, so it can be unit-tested in node and used by the bell
// without a browser.
//
// SSR-safe: no window/document at import time. Named exports only. No user-facing strings.

/** The three states a notification centre can be in. */
export type ShellInboxState = 'loading' | 'empty' | 'ready';

/** The facts the bell reads out of a snapshot. */
export interface ShellInboxFacts {
  /** The notifications the product's controller resolved. */
  readonly items: readonly unknown[];
  /**
   * `false` while the first load is still running, `true` once it has completed, and
   * `undefined` when the product does not use the flag at all.
   */
  readonly loaded?: boolean;
}

/**
 * The state of the inbox.
 *
 * A snapshot that says it is still loading is `loading`, whatever it carries: an inbox that is
 * still arriving says nothing about how many notifications there are, and an actor who is told
 * "no notifications" stops looking.
 *
 * A snapshot that does not use the flag is trusted: a product that has already resolved its
 * data does not have to say so, and an empty snapshot of resolved data is an empty inbox. The
 * one promise the snapshot makes is `loaded: false` while the load is running.
 */
export function resolveInboxState(snapshot: ShellInboxFacts): ShellInboxState {
  if (snapshot.loaded === false) return 'loading';
  return snapshot.items.length === 0 ? 'empty' : 'ready';
}
