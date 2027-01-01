import { describe, expect, it } from 'vitest';
import { visibility } from '@ottili/foundation-core/policy';
import type { FoundationContext } from '@ottili/foundation-core/context';
import { buildNavigation, flattenNavigation, holds, type NavigationEnv, type NavigationItemNode } from '../../src/navigation/build-navigation.js';
import { ADMIN, DE, EN, OTHER_PRODUCT, PRINCIPALS, SALES } from './fixture-product.js';

const env = (over: Partial<NavigationEnv> = {}): NavigationEnv => ({ production: true, catalogues: { en: EN, de: DE }, ...over });
const FILES = [SALES, ADMIN];
const labels = (principal: keyof typeof PRINCIPALS, entitlements: string[], locale = 'en', e: Partial<NavigationEnv> = {}) =>
  flattenNavigation(buildNavigation(FILES, PRINCIPALS[principal], entitlements, locale, env(e))).map((i) => i.id);

describe('buildNavigation — who sees what', () => {
  it('admin (holds everything) sees every ready page with an entry, in order, and the external link', () => {
    const tree = buildNavigation(FILES, PRINCIPALS.admin, ['feature.pricing'], 'en', env());
    // A group is ordered by its first entry; equal orders fall back to the label (Administration < Sales).
    expect(tree.nodes.map((n) => `${n.kind}:${n.id}`)).toEqual([
      'item:admin.home',
      'group:nav.group.personal',
      'group:nav.group.admin',
      'group:nav.group.sales',
    ]);
    const sales = tree.nodes.find((n) => n.id === 'nav.group.sales');
    expect(sales && sales.kind === 'group' && sales.children.map((c) => c.id)).toEqual(['sales.quotes', 'sales.orders', 'sales.pricing']);
    const admin = tree.nodes.find((n) => n.id === 'nav.group.admin');
    // admin.files has a splat route and cannot be a link; the external documentation link comes last.
    expect(admin && admin.kind === 'group' && admin.children.map((c) => `${c.id}${c.external ? ' (external)' : ''}`)).toEqual([
      'admin.users', 'admin.audit', 'admin.nav.docs (external)',
    ]);
  });

  it('member sees only what the permissions allow', () => {
    const ids = labels('member', []);
    // admin.users requires `admin.*`: a wildcard requirement is met by any held admin.… permission.
    expect(ids).toEqual(['admin.home', 'sales.nav.orders-alias', 'sales.nav.sample', 'admin.users', 'admin.audit', 'admin.nav.docs', 'sales.quotes', 'sales.orders']);
    expect(ids).not.toContain('sales.pricing');
    expect(ids).not.toContain('sales.nav.ghost');
  });

  it('viewer sees the read pages only; a page behind sales.quote.read is not drawn', () => {
    const ids = labels('viewer', []);
    expect(ids).toEqual(['admin.home', 'sales.nav.orders-alias', 'sales.nav.sample', 'sales.orders', 'admin.nav.docs']);
  });

  it('a group whose entries are all filtered out is not drawn', () => {
    const noLinks = { ...ADMIN, navigation: [] };
    const tree = buildNavigation([SALES, noLinks], PRINCIPALS.nobody, [], 'en', env());
    expect(tree.nodes.map((n) => n.id)).toEqual(['admin.home']);
    const viewer = buildNavigation([SALES, noLinks], PRINCIPALS.viewer, [], 'en', env());
    expect(viewer.nodes.map((n) => n.id)).toEqual(['admin.home', 'nav.group.personal', 'nav.group.sales']);
  });

  it('nobody sees the public home page and the external link, nothing else', () => {
    expect(labels('nobody', [])).toEqual(['admin.home', 'admin.nav.docs']);
  });

  it('a missing entitlement removes the entry; showLocked keeps it, marked', () => {
    expect(labels('admin', [])).not.toContain('sales.pricing');
    const locked = flattenNavigation(buildNavigation(FILES, PRINCIPALS.admin, [], 'en', env({ showLocked: true }))).find((i) => i.id === 'sales.pricing');
    expect(locked?.locked).toEqual({ entitlement: 'feature.pricing' });
    const open = flattenNavigation(buildNavigation(FILES, PRINCIPALS.admin, ['feature.pricing'], 'en', env({ showLocked: true }))).find((i) => i.id === 'sales.pricing');
    expect(open?.locked).toBeUndefined();
  });

  it('a missing permission is never "locked": it is dropped even with showLocked', () => {
    expect(labels('viewer', [], 'en', { showLocked: true })).not.toContain('sales.quotes');
  });

  it('capabilities are required in addition to permissions', () => {
    const insightsFor = (p: keyof typeof PRINCIPALS) => labels(p, [], 'en', { production: false }).includes('sales.insights');
    expect(insightsFor('admin')).toBe(true);
    expect(insightsFor('wildcard')).toBe(true);
    expect(insightsFor('member')).toBe(false);
  });

  it('wildcards: a held sales.* covers sales.…, a required admin.* is met by any admin.… permission', () => {
    const ids = labels('wildcard', ['feature.pricing']);
    expect(ids).toContain('sales.pricing');
    expect(ids).toContain('admin.users');
    expect(holds(new Set(['admin.audit.read']), 'admin.*')).toBe(true);
    expect(holds(new Set(['administrator.read']), 'admin.*')).toBe(false);
    expect(holds(new Set(['sales.*']), 'sales.quote.read')).toBe(true);
    expect(holds(new Set(['sales.*']), 'salesforce.quote.read')).toBe(false);
  });
});

describe('buildNavigation — maturity', () => {
  it('production hides preview and hidden pages', () => {
    const ids = labels('admin', ['feature.pricing']);
    expect(ids).not.toContain('sales.insights');
    expect(ids).not.toContain('sales.secret');
  });

  it('outside production preview is shown, hidden never', () => {
    const ids = labels('admin', ['feature.pricing'], 'en', { production: false });
    expect(ids).toContain('sales.insights');
    expect(ids).not.toContain('sales.secret');
  });

  it('showPreview overrides the environment either way', () => {
    expect(labels('admin', [], 'en', { production: true, showPreview: true })).toContain('sales.insights');
    expect(labels('admin', [], 'en', { production: false, showPreview: false })).not.toContain('sales.insights');
  });
});

describe('buildNavigation — never an entry without a page', () => {
  const tree = buildNavigation(FILES, PRINCIPALS.admin, ['feature.pricing'], 'en', env());
  const ids = flattenNavigation(tree).map((i) => i.id);

  it('drops a navigation entry whose page does not exist, and says so', () => {
    expect(ids).not.toContain('sales.nav.ghost');
    expect(tree.diagnostics.some((d) => d.code === 'dead-entry' && d.id === 'sales.nav.ghost')).toBe(true);
  });

  it('does not emit child pages, nav:false pages or redirects', () => {
    for (const id of ['sales.order', 'sales.order-new', 'sales.old']) expect(ids).not.toContain(id);
  });

  it('does not emit a dynamic route as an entry, but a concrete instance of one through an extra entry', () => {
    expect(ids).not.toContain('admin.files');
    expect(tree.diagnostics.some((d) => d.code === 'dynamic-route' && d.id === 'admin.files')).toBe(true);
    const sample = flattenNavigation(tree).find((i) => i.id === 'sales.nav.sample');
    expect(sample?.href).toBe('/sales/orders/42');
  });

  it('every emitted item with a pageId points at a page that exists', () => {
    const known = new Set(FILES.flatMap((f) => f.pages.map((p) => p.id)));
    for (const item of flattenNavigation(tree)) if (item.pageId !== undefined) expect(known.has(item.pageId)).toBe(true);
  });

  it('an alias entry borrows the access of its page', () => {
    expect(labels('nobody', [])).not.toContain('sales.nav.orders-alias');
    expect(labels('viewer', [])).toContain('sales.nav.orders-alias');
  });

  it('only the requested product is used', () => {
    const t = buildNavigation([SALES, OTHER_PRODUCT], PRINCIPALS.admin, [], 'en', env({ product: 'one.ld3' }));
    expect(flattenNavigation(t).map((i) => i.id)).toEqual(['ld3.topics']);
  });

  it('a duplicate page id keeps the first and reports', () => {
    const dup = { ...ADMIN, pages: [...ADMIN.pages, { ...ADMIN.pages[1]!, route: '/admin/other' }] };
    const t = buildNavigation([dup], PRINCIPALS.admin, [], 'en', env());
    expect(t.diagnostics.some((d) => d.code === 'duplicate-page-id')).toBe(true);
    expect(flattenNavigation(t).filter((i) => i.id === 'admin.users')).toHaveLength(1);
  });
});

describe('buildNavigation — labels', () => {
  const find = (tree: ReturnType<typeof buildNavigation>, id: string): NavigationItemNode => {
    const item = flattenNavigation(tree).find((i) => i.id === id);
    if (!item) throw new Error(`no item ${id}`);
    return item;
  };

  it('resolves through the catalogue of the locale', () => {
    const de = buildNavigation(FILES, PRINCIPALS.admin, ['feature.pricing'], 'de', env());
    expect(find(de, 'sales.orders').label).toBe('Aufträge');
    expect(de.nodes.find((n) => n.id === 'nav.group.sales')?.label).toBe('Verkauf');
  });

  it('a key missing in de falls back to en, and a key in neither falls back to the key and is reported', () => {
    const missing: string[] = [];
    const de = buildNavigation(FILES, PRINCIPALS.admin, ['feature.pricing'], 'de', env({ onMissingKey: (k) => missing.push(k) }));
    expect(find(de, 'admin.home').label).toBe('Home');
    expect(find(de, 'admin.nav.docs').label).toBe('Documentation');
    const broken = buildNavigation([{ ...ADMIN, pages: ADMIN.pages.slice(0, 1) }], PRINCIPALS.admin, [], 'en', env({ catalogues: { en: {} }, onMissingKey: (k) => missing.push(k) }));
    expect(find(broken, 'admin.home').label).toBe('page.home');
    expect(missing).toContain('page.home');
    expect(broken.diagnostics.some((d) => d.code === 'missing-label-key')).toBe(true);
  });

  it('orders by label inside equal order values, using the locale', () => {
    const files = [{ ...ADMIN, pages: [
      { ...ADMIN.pages[1]!, id: 'a.second', title_key: 'page.users', order: 1, required_permissions: [] as string[], public: true },
      { ...ADMIN.pages[1]!, id: 'a.first', title_key: 'page.audit', order: 1, required_permissions: [] as string[], public: true },
    ], navigation: [] }] as typeof FILES;
    expect(flattenNavigation(buildNavigation(files, PRINCIPALS.nobody, [], 'en', env())).map((i) => i.id)).toEqual(['a.first', 'a.second']);
  });

  it('accepts a locale tag the Intl API rejects (a pseudo-locale) without throwing', () => {
    expect(() => buildNavigation(FILES, PRINCIPALS.admin, [], 'xx-@@', env({ catalogues: { en: EN } }))).not.toThrow();
  });

  it('hrefFor builds the href (company scope)', () => {
    const t = buildNavigation(FILES, PRINCIPALS.admin, [], 'en', env({ hrefFor: (r) => `/c/acme${r === '/' ? '' : r}` }));
    expect(find(t, 'sales.orders').href).toBe('/c/acme/sales/orders');
    expect(find(t, 'admin.home').href).toBe('/c/acme');
    expect(find(t, 'admin.nav.docs').href).toBe('https://docs.example.test/admin');
  });
});

describe('buildNavigation — purity', () => {
  it('does not depend on the order of the input and does not mutate it', () => {
    const before = JSON.stringify(FILES);
    const a = buildNavigation([SALES, ADMIN], PRINCIPALS.admin, ['feature.pricing'], 'en', env());
    const b = buildNavigation([ADMIN, SALES], PRINCIPALS.admin, ['feature.pricing'], 'en', env());
    expect(a.nodes).toEqual(b.nodes);
    expect(JSON.stringify(FILES)).toBe(before);
  });
});

describe('buildNavigation agrees with foundation-core visibility() for exact ids', () => {
  // The builder must not be a second opinion on who may see what. For plain (non-wildcard) ids the
  // answer of `visibility()` and of `holds()` has to be the same.
  const ctx = (permissions: string[], entitled: string[]) => ({ authorization: { permissions: new Set(permissions), entitledCapabilities: new Set(entitled) } }) as unknown as FoundationContext;
  const held = [[], ['a.read'], ['a.read', 'a.write'], ['b.read']];
  const required = [[], ['a.read'], ['a.read', 'a.write'], ['a.read', 'b.read'], ['c.read']];
  it('matches on a matrix of held and required permissions', () => {
    for (const h of held) {
      for (const r of required) {
        const core = visibility(ctx(h, []), { permissions: r }).kind === 'show';
        const mine = r.every((p) => holds(new Set(h), p));
        expect(mine, `held ${JSON.stringify(h)} required ${JSON.stringify(r)}`).toBe(core);
      }
    }
  });
  it('matches on entitlements: a missing one is not "show" in core and is dropped here', () => {
    for (const e of [[], ['f.x'], ['f.x', 'f.y']]) {
      for (const r of [[], ['f.x'], ['f.x', 'f.y'], ['f.z']]) {
        const core = visibility(ctx([], e), { entitlements: r }).kind === 'show';
        expect(r.every((x) => holds(new Set(e), x))).toBe(core);
      }
    }
  });
});
