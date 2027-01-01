// @ottili/foundation-shell — navigation/build-navigation
//
// The navigation tree of a product, built from the pages its modules contribute
// (`page-contribution.ts`). A pure function: no React, no browser API, no I/O.
//
//   contributions ──► drop what the actor may not open ──► drop what the environment hides ──►
//   group and order ──► resolve labels through the message catalogue ──► tree
//
// What it guarantees, each pinned by a test:
//
//   * An entry is emitted only when its page exists. A navigation entry that points at a page
//     nobody declared (the dead entry the build gate calls R2) is dropped here too, and reported
//     in `diagnostics`, so a gate that was never run cannot put a dead link in front of a user.
//   * Pages that are not `ready` stay out of production. `preview` appears where the environment
//     allows it, `hidden` never.
//   * Filtering is presentation only. `services/gateway` refuses the route regardless of what
//     any client drew (see `resolveNavigation` in `@ottili/foundation-core/navigation`, whose
//     rule this follows: an entry the actor may not open is dropped rather than disabled).
//   * A label comes from the catalogue of the locale, falls back to `en`, and falls back to the
//     key itself — a visible key is a bug report anyone can file (`createTranslator`).
//
// Permission rule (the same as `visibility()` in `@ottili/foundation-core/policy` for exact
// ids, plus prefix wildcards): ALL required permissions, ALL required capabilities and ALL
// required entitlements must be held. `crm.*` as a *requirement* is met by any held permission
// under `crm.`; a held `crm.*` covers every `crm.…` requirement. A test compares this module with
// `visibility()` so the two cannot drift.

import { createTranslator, type MessageCatalogue } from '@ottili/foundation-core/i18n';
import type { ResolvedNavigationItem } from '@ottili/foundation-contracts/manifest';
import type { AnyPageContribution, NavigationEntryContribution, PageContributionFile, PageMaturity } from './page-contribution.js';
import { isRedirect } from './page-contribution.js';

/** What the actor holds. Sets or arrays; wildcards (`crm.*`) are allowed in the held permissions. */
export interface NavigationPrincipal {
  readonly permissions: Iterable<string>;
  readonly capabilities?: Iterable<string>;
}

export interface NavigationEnv {
  /** In production only `ready` pages are shown, unless `showPreview` says otherwise. */
  readonly production: boolean;
  /** Show `preview` pages. Default: `!production`. `hidden` pages are never shown. */
  readonly showPreview?: boolean;
  /** Message catalogues per locale. `en` is the fallback for a key missing in the requested locale. */
  readonly catalogues: Readonly<Record<string, MessageCatalogue>>;
  /** Keep an entry whose entitlement is missing as `locked` instead of dropping it (upsell surfaces). */
  readonly showLocked?: boolean;
  /** Build the href of a route, e.g. `companyScopedHref(slug, route)`. Default: the route itself. */
  readonly hrefFor?: (route: string) => string;
  /** Only pages of this product are used when the files name several. */
  readonly product?: string;
  /** Called for every label key absent from both the locale and the `en` catalogue. */
  readonly onMissingKey?: (key: string, locale: string) => void;
}

export interface NavigationItemNode {
  readonly kind: 'item';
  /** The page id, or the id of the extra navigation entry. */
  readonly id: string;
  readonly pageId?: string;
  readonly labelKey: string;
  readonly label: string;
  readonly route?: string;
  readonly href: string;
  readonly external: boolean;
  readonly icon?: string;
  readonly order: number;
  readonly maturity: PageMaturity;
  /** Set only when `showLocked` kept an entry whose entitlement is missing. */
  readonly locked?: { readonly entitlement: string };
}

export interface NavigationGroupNode {
  readonly kind: 'group';
  readonly id: string;
  readonly labelKey: string;
  readonly label: string;
  readonly order: number;
  readonly children: readonly NavigationItemNode[];
}

export type NavigationNode = NavigationGroupNode | NavigationItemNode;

export type NavigationDiagnosticCode =
  | 'dead-entry'
  | 'dynamic-route'
  | 'duplicate-page-id'
  | 'missing-label-key';

export interface NavigationDiagnostic {
  readonly code: NavigationDiagnosticCode;
  readonly id: string;
  readonly message: string;
}

export interface NavigationTree {
  readonly nodes: readonly NavigationNode[];
  readonly diagnostics: readonly NavigationDiagnostic[];
}

const toSet = (v: Iterable<string> | undefined): ReadonlySet<string> => new Set(v ?? []);

/** Is `required` met by what is held? Exact id, held wildcard, or a wildcard requirement. */
export function holds(held: ReadonlySet<string>, required: string): boolean {
  if (held.has(required) || held.has('*')) return true;
  if (required.endsWith('.*')) {
    const prefix = required.slice(0, -1); // keeps the trailing dot
    for (const h of held) if (h.startsWith(prefix) || h === required) return true;
    return false;
  }
  const parts = required.split('.');
  for (let i = parts.length - 1; i >= 1; i -= 1) {
    if (held.has(`${parts.slice(0, i).join('.')}.*`)) return true;
  }
  return false;
}

type Access = { readonly ok: true } | { readonly ok: false; readonly reason: 'permission' } | { readonly ok: false; readonly reason: 'entitlement'; readonly entitlement: string };

function accessOf(page: AnyPageContribution, permissions: ReadonlySet<string>, capabilities: ReadonlySet<string>, entitlements: ReadonlySet<string>): Access {
  if (isRedirect(page)) return { ok: true };
  if (page.public === true) return { ok: true };
  const missingEntitlement = (page.required_entitlements ?? []).find((e) => !holds(entitlements, e));
  if (missingEntitlement !== undefined) return { ok: false, reason: 'entitlement', entitlement: missingEntitlement };
  const permitted =
    (page.required_permissions ?? []).every((p) => holds(permissions, p)) &&
    (page.required_capabilities ?? []).every((c) => holds(capabilities, c));
  return permitted ? { ok: true } : { ok: false, reason: 'permission' };
}

const isDynamic = (route: string): boolean => route.includes(':') || route.includes('*');
const normalize = (route: string): string => {
  const r = route.split('#')[0]?.split('?')[0] ?? route;
  return r.length > 1 ? r.replace(/\/+$/, '') : r;
};
const routeKey = (route: string): string => normalize(route).replace(/:[A-Za-z_][A-Za-z0-9_]*/g, ':');

function routeMatches(pattern: string, concrete: string): boolean {
  const p = normalize(pattern).split('/').filter(Boolean);
  const c = normalize(concrete).split('/').filter(Boolean);
  for (let i = 0; i < p.length; i += 1) {
    if (p[i] === '*') return true;
    if (i >= c.length) return false;
    if (p[i]?.startsWith(':')) continue;
    if (p[i] !== c[i]) return false;
  }
  return p.length === c.length;
}

const orderOf = (n: { readonly order?: number }): number => (typeof n.order === 'number' ? n.order : Number.POSITIVE_INFINITY);
const compareText = (a: string, b: string, locale: string): number => {
  let c = 0;
  try {
    c = a.localeCompare(b, locale, { sensitivity: 'base' });
  } catch {
    c = 0; // a locale tag Intl does not accept (a pseudo-locale) orders by code point below
  }
  return c || (a < b ? -1 : a > b ? 1 : 0);
};

export function buildNavigation(
  contributions: readonly PageContributionFile[],
  principal: NavigationPrincipal,
  entitlements: Iterable<string>,
  locale: string,
  env: NavigationEnv,
): NavigationTree {
  const diagnostics: NavigationDiagnostic[] = [];
  const permissions = toSet(principal.permissions);
  const capabilities = toSet(principal.capabilities);
  const entitled = toSet(entitlements);
  const showPreview = env.showPreview ?? !env.production;
  const hrefFor = env.hrefFor ?? ((route: string) => route);

  const catalogue: MessageCatalogue = Object.freeze({ ...(env.catalogues['en'] ?? {}), ...(env.catalogues[locale] ?? {}) });
  const translate = createTranslator(catalogue, (key) => {
    diagnostics.push({ code: 'missing-label-key', id: key, message: `label key ${key} is in no catalogue for ${locale}` });
    env.onMissingKey?.(key, locale);
  });

  const files = contributions.filter((f) => env.product === undefined || f.product === env.product);
  const pages: AnyPageContribution[] = [];
  const extra: NavigationEntryContribution[] = [];
  const seen = new Set<string>();
  for (const file of files) {
    for (const page of file.pages) {
      if (seen.has(page.id)) {
        diagnostics.push({ code: 'duplicate-page-id', id: page.id, message: `page id ${page.id} is declared twice; the first declaration wins` });
        continue;
      }
      seen.add(page.id);
      pages.push(page);
    }
    for (const entry of file.navigation ?? []) extra.push(entry);
  }
  const pageById = new Map(pages.map((p) => [p.id, p]));

  const shown = (page: AnyPageContribution): boolean => {
    const maturity = page.maturity ?? 'ready';
    if (maturity === 'hidden') return false;
    if (maturity === 'preview') return showPreview;
    return true;
  };

  const items: Array<{ group: string | null; node: NavigationItemNode }> = [];
  const emit = (page: AnyPageContribution, entry: { id: string; labelKey: string; group: string | null; order: number | undefined; route: string; icon?: string }): void => {
    if (isRedirect(page) || !shown(page)) return;
    const access = accessOf(page, permissions, capabilities, entitled);
    let locked: { entitlement: string } | undefined;
    if (!access.ok) {
      if (access.reason === 'entitlement' && env.showLocked === true) locked = { entitlement: access.entitlement };
      else return;
    }
    items.push({
      group: entry.group,
      node: {
        kind: 'item', id: entry.id, pageId: page.id, labelKey: entry.labelKey, label: translate(entry.labelKey),
        route: entry.route, href: hrefFor(entry.route), external: false, ...(entry.icon === undefined ? {} : { icon: entry.icon }),
        order: entry.order ?? Number.POSITIVE_INFINITY, maturity: page.maturity ?? 'ready', ...(locked ? { locked } : {}),
      },
    });
  };

  // 1. Pages that are their own navigation entry.
  for (const page of pages) {
    if (isRedirect(page) || page.nav === false) continue;
    const selfEntry = page.nav === true || page.nav_group !== undefined;
    if (!selfEntry) continue; // a child or detail page, or one reached only through an extra entry
    if (isDynamic(page.route)) {
      diagnostics.push({ code: 'dynamic-route', id: page.id, message: `page ${page.id} has a dynamic route (${page.route}) and cannot be a navigation entry` });
      continue;
    }
    emit(page, { id: page.id, labelKey: page.title_key, group: page.nav_group ?? null, order: page.order, route: normalize(page.route), ...(page.icon === undefined ? {} : { icon: page.icon }) });
  }

  // 2. Extra entries: they borrow the access rule of the page they point at.
  for (const entry of extra) {
    if (entry.href !== undefined) {
      if (entry.external !== true) continue;
      items.push({
        group: entry.nav_group ?? null,
        node: { kind: 'item', id: entry.id, labelKey: entry.label_key, label: translate(entry.label_key), href: entry.href, external: true, ...(entry.icon === undefined ? {} : { icon: entry.icon }), order: entry.order ?? Number.POSITIVE_INFINITY, maturity: 'ready' },
      });
      continue;
    }
    const target = entry.page_id !== undefined
      ? pageById.get(entry.page_id)
      : entry.route !== undefined
        ? pages.find((p) => !isRedirect(p) && (routeKey(p.route) === routeKey(entry.route as string) || (!isDynamic(entry.route as string) && routeMatches(p.route, entry.route as string))))
        : undefined;
    if (target === undefined) {
      diagnostics.push({ code: 'dead-entry', id: entry.id, message: `navigation entry ${entry.id} points to no declared page` });
      continue;
    }
    const route = entry.route !== undefined ? normalize(entry.route) : normalize(target.route);
    if (isDynamic(route)) {
      diagnostics.push({ code: 'dynamic-route', id: entry.id, message: `navigation entry ${entry.id} resolves to the dynamic route ${route}` });
      continue;
    }
    emit(target, { id: entry.id, labelKey: entry.label_key, group: entry.nav_group ?? null, order: entry.order, route, ...(entry.icon === undefined ? {} : { icon: entry.icon }) });
  }

  // 3. Group and order. A group is ordered by its first entry, an ungrouped entry by its own order.
  const byGroup = new Map<string, NavigationItemNode[]>();
  const top: NavigationNode[] = [];
  for (const { group, node } of items) {
    if (group === null) { top.push(node); continue; }
    const list = byGroup.get(group) ?? [];
    list.push(node);
    byGroup.set(group, list);
  }
  const cmpItems = (a: NavigationItemNode, b: NavigationItemNode): number =>
    (orderOf(a) === orderOf(b) ? 0 : orderOf(a) < orderOf(b) ? -1 : 1) || compareText(a.label, b.label, locale) || compareText(a.id, b.id, 'en');
  for (const [key, list] of byGroup) {
    const children = [...list].sort(cmpItems);
    top.push({ kind: 'group', id: key, labelKey: key, label: translate(key), order: Math.min(...children.map((c) => c.order)), children });
  }
  const nodes = top.sort((a, b) => (a.order === b.order ? 0 : a.order < b.order ? -1 : 1) || compareText(a.label, b.label, locale) || compareText(a.id, b.id, 'en'));
  return { nodes, diagnostics };
}

/** Flatten a tree to its items, depth first: what a mobile list or a command palette wants. */
export function flattenNavigation(tree: NavigationTree): NavigationItemNode[] {
  return tree.nodes.flatMap((n) => (n.kind === 'group' ? [...n.children] : [n]));
}

/**
 * The tree as the flat list `ShellSidebar` renders (`ResolvedNavigationItem[]`, depth 0 and 1).
 *
 * A group becomes a depth-0 entry that points at its first item; its items follow at depth 1.
 * An entry kept as `locked` (see `showLocked`) is `permitted: false`, which the sidebar renders as
 * a link that does not navigate.
 */
export function toResolvedNavigation(tree: NavigationTree): ResolvedNavigationItem[] {
  const out: ResolvedNavigationItem[] = [];
  const item = (n: NavigationItemNode, depth: number): ResolvedNavigationItem => ({
    item: { id: n.id, label_key: n.labelKey, route: n.route ?? n.href, ...(n.icon === undefined ? {} : { icon: n.icon }), order: Number.isFinite(n.order) ? n.order : 0, required_permissions: [] },
    depth,
    href: n.href,
    permitted: n.locked === undefined,
  });
  for (const node of tree.nodes) {
    if (node.kind === 'item') { out.push(item(node, 0)); continue; }
    const first = node.children[0];
    if (first === undefined) continue;
    out.push({
      item: { id: node.id, label_key: node.labelKey, route: first.route ?? first.href, order: Number.isFinite(node.order) ? node.order : 0, required_permissions: [] },
      depth: 0,
      href: first.href,
      permitted: true,
    });
    for (const child of node.children) out.push(item(child, 1));
  }
  return out;
}
