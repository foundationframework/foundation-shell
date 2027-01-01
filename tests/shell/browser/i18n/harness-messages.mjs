// PLT-W1-62 — the harness's own translation table.
//
// The gateway bootstrap carries the labels of the navigation and the notifications in the
// language of the company the actor is in. This file is that table: German first, English
// second, identical keys.
//
// It is a catalogue and not code, and it lives under `i18n/` for that reason: the German of
// a product's content belongs in a translation catalogue, never in code, comments,
// identifiers or documentation. The truth kit's language gate skips catalogues for exactly
// that reason.

/** The labels of the navigation entries and of the products, per locale. */
export const NAV_LABELS = {
  de: {
    'nav.hq': 'HQ',
    'nav.hq.orders': 'Aufträge',
    'nav.hq.customers': 'Kunden',
    'nav.ld3': 'LD3',
    'nav.ld3.research': 'Forschung',
    'nav.console': 'Console',
    'product.hq': 'HQ',
    'product.hq.description': 'ERP, CRM, Finanzen',
    'product.ld3': 'LD3',
    'product.ld3.description': 'Forschung und Inhalte',
    'product.console': 'Console',
    'product.console.description': 'Mandantenverwaltung',
    'page.description': 'Alle Aufträge, die Sie in dieser Gesellschaft sehen dürfen.',
    'page.content': 'Der Auftragsbestand dieser Gesellschaft.',
  },
  en: {
    'nav.hq': 'HQ',
    'nav.hq.orders': 'Orders',
    'nav.hq.customers': 'Customers',
    'nav.ld3': 'LD3',
    'nav.ld3.research': 'Research',
    'nav.console': 'Console',
    'product.hq': 'HQ',
    'product.hq.description': 'ERP, CRM, finance',
    'product.ld3': 'LD3',
    'product.ld3.description': 'Research and content',
    'product.console': 'Console',
    'product.console.description': 'Tenant administration',
    'page.description': 'Every order you are allowed to see in this company.',
    'page.content': 'The order book of this company.',
  },
};

/** The content of the notifications the bell shows, per locale. */
export const NOTIFICATION_MESSAGES = {
  de: {
    'notification.order_released': 'Auftrag 4711 freigegeben',
    'notification.delivery_delayed': 'Lieferung verspätet',
  },
  en: {
    'notification.order_released': 'Order 4711 released',
    'notification.delivery_delayed': 'Delivery delayed',
  },
};

/**
 * The message table of a locale.
 *
 * @param {string} locale the locale of the company the actor is in
 * @returns {Record<string, string>} the messages of that locale
 */
export function messagesFor(locale) {
  return NOTIFICATION_MESSAGES[locale] ?? NOTIFICATION_MESSAGES.en;
}
