// PLT-W1-62 — the states of the browser harness that only the conformance run needs.
//
// The harness itself stays the shell as a product wires it. The states that exist for the
// accessibility run — a session that is being re-authenticated, a search field the product
// rejected, a trail deep enough to be collapsed — live here, so the harness does not grow
// with every new state and the run can reach each of them by name.

import { createElement as h, useMemo, useState } from 'react';

/** A trail deep enough for the breadcrumbs to collapse its middle. */
export const DEEP_BREADCRUMBS = [
  { labelKey: 'nav.hq' },
  { labelKey: 'nav.hq.orders' },
  { labelKey: 'nav.hq.orders.open' },
  { labelKey: 'nav.hq.orders.open.lines' },
  { labelKey: 'nav.hq.orders.open.lines.detail' },
  { labelKey: 'nav.hq.orders.open.lines.detail.audit' },
];

/**
 * The states the conformance run drives.
 *
 * @returns {{sessionBusy: boolean, searchInvalid: boolean, deepBreadcrumbs: boolean, api: object}} the states
 */
export function useHarnessStates() {
  const [sessionBusy, setSessionBusy] = useState(false);
  const [searchInvalid, setSearchInvalid] = useState(false);
  const [deepBreadcrumbs, setDeepBreadcrumbs] = useState(false);
  const api = useMemo(
    () => ({ setSessionBusy, setSearchInvalid, setDeepBreadcrumbs }),
    [],
  );
  return { sessionBusy, searchInvalid, deepBreadcrumbs, api };
}

/**
 * The search field of the command palette.
 *
 * The field belongs to the product; the dialog around it belongs to the shell. The invalid
 * state is the one a product produces when it rejects the query: the field says so with
 * `aria-invalid` and the message is bound to it with `aria-describedby`, so a screen reader
 * reads the reason and not only the fact.
 *
 * @param {{invalid: boolean, label: string}} props the state of the field
 * @returns {import('react').ReactElement} the field
 */
export function HarnessSearchField({ invalid, label }) {
  return h('input', {
    type: 'text',
    'aria-label': label,
    'aria-invalid': invalid ? 'true' : undefined,
    'aria-describedby': invalid ? 'harness-search-error' : undefined,
  });
}

/**
 * The message of the invalid search field.
 *
 * @param {{label: string}} props the copy of the message
 * @returns {import('react').ReactElement|null} the message
 */
export function HarnessSearchError({ label }) {
  if (label === '') return null;
  return h('p', { id: 'harness-search-error' }, label);
}
