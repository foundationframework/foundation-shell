// PLT-W1-62 — the gateway bootstrap fixture the browser harness renders.
//
// The fixture is the *shape* the gateway hands the shell: the actor, the companies the actor
// may see, the products the company has installed, the entitlements the company's plan
// carries and the navigation the gateway resolved. It is deliberately a fixture and not a
// mock of a service: the browser run proves how the shell reacts to a bootstrap, not that the
// gateway produces one (that is the gateway's own job, covered by its own suite).

import { messagesFor, NAV_LABELS } from './i18n/harness-messages.mjs';

export { NAV_LABELS };

/** The navigation entries the gateway resolves, in the flat, depth-labelled shape. */
const NAVIGATION = [
  { id: 'nav.hq', label_key: 'nav.hq', route: '/hq', icon: null },
  { id: 'nav.hq.orders', label_key: 'nav.hq.orders', route: '/hq/orders', icon: null },
  { id: 'nav.hq.customers', label_key: 'nav.hq.customers', route: '/hq/customers', icon: null },
  { id: 'nav.ld3', label_key: 'nav.ld3', route: '/ld3', icon: null },
  { id: 'nav.ld3.research', label_key: 'nav.ld3.research', route: '/ld3/research', icon: null },
  { id: 'nav.console', label_key: 'nav.console', route: '/console', icon: null },
];

/**
 * The entitlement of a product inside a company. `entitled` is the plan's entitlement,
 * `permitted` is the actor's permission inside the company. A product is offered to the
 * shell only when both are true — the same rule the gateway's `resolveNavigation` applies.
 */
const ENTITLEMENTS = {
  co_alpha: {
    hq: { entitled: true, permitted: true },
    ld3: { entitled: true, permitted: true },
    console: { entitled: false, permitted: false },
  },
  co_beta: {
    hq: { entitled: true, permitted: true },
    ld3: { entitled: false, permitted: true },
    console: { entitled: true, permitted: true },
  },
};

/** The companies the actor may see. `co_gamma` is visible but not a membership. */
export const COMPANIES = [
  {
    company_id: 'co_alpha',
    display_name: 'Alpha Werk GmbH',
    slug: 'alpha',
    locale: 'de',
    currency: 'EUR',
    timezone: 'Europe/Berlin',
    density: 'comfortable',
  },
  {
    company_id: 'co_beta',
    display_name: 'Beta Handel AG',
    slug: 'beta',
    locale: 'en',
    currency: 'EUR',
    timezone: 'Europe/Berlin',
    density: 'compact',
  },
  {
    company_id: 'co_gamma',
    display_name: 'Gamma Logistik KG',
    slug: 'gamma',
    locale: 'de',
    currency: 'EUR',
    timezone: 'Europe/Berlin',
    density: 'comfortable',
  },
];

/** The companies the actor may see but not enter. */
export const UNAVAILABLE_COMPANY_IDS = ['co_gamma'];

export const ACTOR = { id: 'usr_1', name: 'Erika Musterfrau' };

/**
 * The navigation the gateway resolves for a company.
 *
 * An entry the actor may not open is dropped, exactly as `resolveNavigation` in
 * `@ottili/foundation-core` drops it: the shell draws what the gateway resolved and never
 * filters on its own.
 */
export function resolveNavigationFor(companyId) {
  const entitlements = ENTITLEMENTS[companyId] ?? {};
  const out = [];
  for (const entry of NAVIGATION) {
    const product = entry.id.split('.')[1];
    const grant = entitlements[product] ?? { entitled: false, permitted: false };
    if (!grant.entitled || !grant.permitted) continue;
    const depth = entry.id.split('.').length - 1;
    out.push({
      item: { id: entry.id, label_key: entry.label_key, route: entry.route, icon: entry.icon },
      depth,
      href: entry.route,
      permitted: true,
    });
  }
  return out;
}

/** The product switcher's entries for a company. */
export function productsFor(companyId) {
  const entitlements = ENTITLEMENTS[companyId] ?? {};
  return ['hq', 'ld3', 'console']
    .filter((product) => (entitlements[product] ?? {}).entitled === true)
    .map((product) => ({
      product_id: product,
      name_key: `product.${product}`,
      description_key: `product.${product}.description`,
    }));
}

/** The breadcrumb trail of the orders page. */
export const BREADCRUMBS = [
  { labelKey: 'nav.hq' },
  { labelKey: 'nav.hq.orders' },
];

/**
 * The notifications the bell shows.

 * The content of a notification is written in the language of the company the actor is in,
 * so the snapshot follows the locale — the same way the real notifications service does.
 */
export function inboxSnapshot(locale = 'en') {
  const messages = messagesFor(locale);
  return {
    items: [
      { id: 'n_1', title: messages['notification.order_released'], created_at: '2026-10-21T09:12:00Z' },
      { id: 'n_2', title: messages['notification.delivery_delayed'], created_at: '2026-10-21T08:02:00Z' },
    ],
    unreadCount: 2,
    loading: false,
    error: null,
    loaded: true,
  };
}

/** The routes the harness renders, one per page-template variant. */
export const ROUTES = {
  '/hq/orders': { variant: 'list', titleKey: 'nav.hq.orders', company: 'co_alpha' },
  '/hq/customers': { variant: 'detail', titleKey: 'nav.hq.customers', company: 'co_alpha' },
  '/ld3/research': { variant: 'dashboard', titleKey: 'nav.ld3.research', company: 'co_alpha' },
  '/console': { variant: 'settings', titleKey: 'nav.console', company: 'co_beta' },
  '/hq/orders/form': { variant: 'form', titleKey: 'nav.hq.orders', company: 'co_alpha' },
  '/hq/orders/blank': { variant: 'blank', titleKey: 'nav.hq.orders', company: 'co_alpha' },
};
