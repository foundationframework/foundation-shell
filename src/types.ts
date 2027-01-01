'use client';
// Blueprint ch. 42 — Shell family / ch. 53 ownership: the shell is Foundation-owned,
// domain-free navigation/frame primitives. These types describe the *inputs a product hands the
// frame*, not any domain payload. They deliberately mirror the wire shapes this workspace already
// carries in `@ottili/foundation-contracts` and `@ottili/contracts-core` (snake_case where the
// contract is snake_case) so a caller can pass resolved data straight through.
//
// Not a port: the v1 shell (*P/src/packages/foundation/shell/src/*) imported `CompanySummary` and
// `ProductSummary` from v1's own `@ottili/foundation-contracts`, which this workspace's v2
// contracts do not carry under those names. Adapting to the v2 contract surface is the change
// this file records, per GAP_AUDIT's shell row.

/** One company the actor may switch to. Mirrors `FoundationCompanyContext` minus context fields. */
export interface CompanySummary {
  readonly company_id: string;
  readonly slug: string;
  readonly display_name: string;
}

/** One product the current company may enter. Mirror of v1's `ProductSummary` for the switcher. */
export interface ProductSummary {
  readonly product_id: string;
  readonly name_key: string;
  readonly description_key?: string;
  /** A `--accent.*` token name when the product carries a distinct accent (SoT §18). */
  readonly accent_token?: string;
}

/** SoT §9 `shell.layout` — which regions are shown by default (§35). */
export type ShellLayout = 'standard' | 'focused' | 'canvas-first';

/** SoT §9 `shell.sidebar` — how wide the rail is and how it collapses. */
export type SidebarMode = 'expanded' | 'compact' | 'optional';

/** One crumb on the breadcrumb trail. */
export interface BreadcrumbItem {
  readonly labelKey?: string;
  readonly label?: string;
  readonly href?: string;
}

/** Shared, overridable customer-visible strings for a shell control (§17.2). */
export interface ShellLabels {
  readonly skipToContent: string;
  readonly skipToNavigation: string;
  readonly mainLandmark: string;
  readonly navigationLandmark: string;
  readonly openNavigation: string;
  readonly closeNavigation: string;
  readonly inspector: string;
  readonly closeInspector: string;
  readonly workbench: string;
}
