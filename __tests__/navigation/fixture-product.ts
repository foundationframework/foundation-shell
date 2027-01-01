// A fixture product for the navigation tests: two modules, three groups, every kind of page.
import type { PageContributionFile } from '../../src/navigation/page-contribution.js';

const page = (over: Record<string, unknown>) => ({
  page_type: 'list', frame: 'standard', component: './ui/pages.jsx#X', required_permissions: ['shop.order.read'], ...over,
});

export const SALES: PageContributionFile = {
  schema_version: 'ottili.page-contributions/v1',
  product: 'one.hq',
  module: 'sales',
  pages: [
    page({ id: 'sales.orders', route: '/sales/orders', title_key: 'page.orders', nav_group: 'nav.group.sales', order: 20 }),
    page({ id: 'sales.quotes', route: '/sales/quotes', title_key: 'page.quotes', nav_group: 'nav.group.sales', order: 10, required_permissions: ['sales.quote.read'] }),
    page({ id: 'sales.order', route: '/sales/orders/:id', title_key: 'page.order', page_type: 'detail', parent_id: 'sales.orders' }),
    page({ id: 'sales.order-new', route: '/sales/orders/new', title_key: 'page.order_new', page_type: 'wizard', nav: false, nav_reason: 'reached from the orders toolbar', required_permissions: ['sales.order.write'] }),
    page({ id: 'sales.pricing', route: '/sales/pricing', title_key: 'page.pricing', nav_group: 'nav.group.sales', order: 30, required_permissions: ['sales.pricing.read'], required_entitlements: ['feature.pricing'] }),
    page({ id: 'sales.insights', route: '/sales/insights', title_key: 'page.insights', page_type: 'report', nav_group: 'nav.group.sales', order: 40, maturity: 'preview', required_capabilities: ['insights.view'], required_permissions: undefined }),
    page({ id: 'sales.secret', route: '/sales/secret', title_key: 'page.secret', nav_group: 'nav.group.sales', maturity: 'hidden' }),
    { id: 'sales.old', route: '/sales/old', title_key: 'page.old', nav_group: 'nav.group.sales', redirect_to: '/sales/orders' },
  ] as PageContributionFile['pages'],
  navigation: [
    { id: 'sales.nav.orders-alias', label_key: 'nav.link.my_orders', nav_group: 'nav.group.personal', order: 5, page_id: 'sales.orders' },
    { id: 'sales.nav.sample', label_key: 'nav.link.sample_order', route: '/sales/orders/42', nav_group: 'nav.group.personal', order: 6 },
    { id: 'sales.nav.ghost', label_key: 'nav.link.ghost', page_id: 'sales.ghost' },
  ],
};

export const ADMIN: PageContributionFile = {
  schema_version: 'ottili.page-contributions/v1',
  product: 'one.hq',
  module: 'admin',
  pages: [
    page({ id: 'admin.home', route: '/', title_key: 'page.home', page_type: 'dashboard', nav: true, order: 0, public: true, required_permissions: undefined }),
    page({ id: 'admin.users', route: '/admin/users', title_key: 'page.users', nav_group: 'nav.group.admin', order: 10, required_permissions: ['admin.*'] }),
    page({ id: 'admin.audit', route: '/admin/audit', title_key: 'page.audit', nav_group: 'nav.group.admin', order: 20, required_permissions: ['admin.audit.read'] }),
    page({ id: 'admin.files', route: '/admin/files/*', title_key: 'page.files', nav_group: 'nav.group.admin', order: 30, required_permissions: ['admin.files.read'] }),
  ] as PageContributionFile['pages'],
  navigation: [{ id: 'admin.nav.docs', label_key: 'nav.link.docs', nav_group: 'nav.group.admin', order: 99, href: 'https://docs.example.test/admin', external: true }],
};

export const OTHER_PRODUCT: PageContributionFile = {
  schema_version: 'ottili.page-contributions/v1',
  product: 'one.ld3',
  pages: [page({ id: 'ld3.topics', route: '/topics', title_key: 'page.topics', nav_group: 'nav.group.sales' })] as PageContributionFile['pages'],
};

export const EN = {
  'nav.group.sales': 'Sales', 'nav.group.admin': 'Administration', 'nav.group.personal': 'My work',
  'page.orders': 'Orders', 'page.quotes': 'Quotes', 'page.pricing': 'Pricing', 'page.insights': 'Insights', 'page.secret': 'Secret',
  'page.home': 'Home', 'page.users': 'Users', 'page.audit': 'Audit log', 'page.files': 'Files', 'page.topics': 'Topics',
  'nav.link.my_orders': 'My orders', 'nav.link.sample_order': 'Order 42', 'nav.link.docs': 'Documentation',
} as const;

export const DE = {
  'nav.group.sales': 'Verkauf', 'nav.group.admin': 'Verwaltung', 'nav.group.personal': 'Meine Arbeit',
  'page.orders': 'Aufträge', 'page.quotes': 'Angebote', 'page.pricing': 'Preise', 'page.insights': 'Auswertungen',
  'page.users': 'Benutzer', 'page.audit': 'Protokoll',
  // page.home, page.files, nav.link.* are deliberately missing: they fall back to en
} as const;

export const PRINCIPALS = {
  admin: { permissions: ['*'], capabilities: ['insights.view'] },
  member: { permissions: ['shop.order.read', 'sales.quote.read', 'sales.order.write', 'admin.audit.read'], capabilities: [] as string[] },
  viewer: { permissions: ['shop.order.read'], capabilities: [] as string[] },
  wildcard: { permissions: ['sales.*', 'admin.*'], capabilities: ['insights.view'] },
  nobody: { permissions: [] as string[], capabilities: [] as string[] },
} as const;
