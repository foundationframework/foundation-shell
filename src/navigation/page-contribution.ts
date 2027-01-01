// @ottili/foundation-shell — navigation/page-contribution
//
// What a module hands the shell. A module has no navigation, no layout and no state handling of
// its own: it declares its pages here (route, title key, navigation group, access, component)
// and the shell draws the navigation, the frame and the states around them.
//
// The field names follow `NavigationContribution` in `@ottili/foundation-contracts/manifest`
// (snake_case: `route`, `order`, `parent_id`, `required_permissions`, `required_entitlements`)
// and `title_key` of the settings and command contributions. The JSON Schema, the validator and
// the build gate live in `tooling/gates/page-contributions/`; a test compares the closed sets
// below with that schema, so a value cannot be added to one side only.
//
// Types and constants only: no React, no browser API, safe to import anywhere.

export const PAGE_CONTRIBUTIONS_SCHEMA_VERSION = 'ottili.page-contributions/v1' as const;

export const PAGE_TYPES = ['dashboard', 'list', 'detail', 'wizard', 'settings', 'inbox', 'report', 'embed'] as const;
export type PageType = (typeof PAGE_TYPES)[number];

export const PAGE_MATURITIES = ['ready', 'preview', 'hidden'] as const;
export type PageMaturity = (typeof PAGE_MATURITIES)[number];

export const PAGE_FRAMES = ['standard', 'custom'] as const;
export type PageFrameKind = (typeof PAGE_FRAMES)[number];

interface PageContributionBase {
  /** Unique per product. */
  readonly id: string;
  /** Route pattern. `:name` is a dynamic segment, a trailing `/*` a splat. */
  readonly route: string;
  /** An i18n key, never visible text. */
  readonly title_key: string;
  /** Label key of the navigation group. A page that carries it, or `nav: true`, is its own entry. */
  readonly nav_group?: string;
  readonly order?: number;
  /** Makes this a child or detail page of another declared page; it needs no entry of its own. */
  readonly parent_id?: string;
  /** `false` = deliberately not in the navigation; then `nav_reason` is required. */
  readonly nav?: boolean;
  readonly nav_reason?: string;
  /** Term-registry key for the in-place explanation of the page's domain terms. */
  readonly help_key?: string;
  readonly icon?: string;
  /** Default `ready`. `preview` is shown only where the environment allows it; `hidden` never. */
  readonly maturity?: PageMaturity;
}

/** A page the user lands on. */
export interface PageContribution extends PageContributionBase {
  readonly page_type: PageType;
  /** `custom` requires `frame_reason`. */
  readonly frame: PageFrameKind;
  readonly frame_reason?: string;
  /** Lazy module specifier relative to the declaring file, optionally `#ExportName`. Required when `maturity` is `ready`. */
  readonly component?: string;
  readonly required_permissions?: readonly string[];
  readonly required_capabilities?: readonly string[];
  readonly required_entitlements?: readonly string[];
  /** Explicitly open to everyone. Exclusive with the two `required_*` access lists. */
  readonly public?: boolean;
}

/** A route that forwards to another declared page; it has no type, frame or access of its own. */
export interface RedirectContribution extends PageContributionBase {
  readonly redirect_to: string;
}

export type AnyPageContribution = PageContribution | RedirectContribution;

/** An extra navigation entry: several menu entries for one page, or a link that leaves the product. */
export interface NavigationEntryContribution {
  readonly id: string;
  readonly label_key: string;
  readonly nav_group?: string;
  readonly order?: number;
  readonly icon?: string;
  /** Exactly one of `page_id`, `route` or `href`. */
  readonly page_id?: string;
  readonly route?: string;
  /** Leaves the product: requires `external: true`. */
  readonly href?: string;
  readonly external?: boolean;
}

export interface PageContributionFile {
  readonly schema_version: typeof PAGE_CONTRIBUTIONS_SCHEMA_VERSION;
  /** `platform.console`, `one.hq`, `one.ld3`. */
  readonly product: string;
  readonly module?: string;
  /** Message catalogues of the product per locale, as paths relative to the file. */
  readonly catalogues?: Readonly<Record<'en' | 'de', readonly string[]>>;
  readonly pages: readonly AnyPageContribution[];
  readonly navigation?: readonly NavigationEntryContribution[];
}

export function isRedirect(page: AnyPageContribution): page is RedirectContribution {
  return (page as RedirectContribution).redirect_to !== undefined;
}
