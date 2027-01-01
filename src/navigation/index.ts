'use client';
// @ottili/foundation-shell — navigation family (re-exported from "../index.js").
//
// The shell's navigation family (SoT §47.4): MobileNav, NavigationGroup, Steps, VerticalTabs.
// Ported from the v1 sources under P/src/packages/foundation/ui/src/navigation/* into this
// package (Blueprint ch. 42/56). Named exports only, per the project's ch. 14 rule (never
// `export *`).

export { MobileNav } from './MobileNav.js';
export type { MobileNavItem, MobileNavProps, MobileNavSlots } from './MobileNav.js';

export { NavigationGroup } from './NavigationGroup.js';
export type { NavigationGroupProps } from './NavigationGroup.js';

export { Steps } from './Steps.js';
export type { Step, StepsProps } from './Steps.js';

export { VerticalTabs } from './VerticalTabs.js';
export type { VerticalTab, VerticalTabsProps } from './VerticalTabs.js';

export { PAGE_CONTRIBUTIONS_SCHEMA_VERSION, PAGE_FRAMES, PAGE_MATURITIES, PAGE_TYPES, isRedirect } from './page-contribution.js';
export type {
  AnyPageContribution,
  NavigationEntryContribution,
  PageContribution,
  PageContributionFile,
  PageFrameKind,
  PageMaturity,
  PageType,
  RedirectContribution,
} from './page-contribution.js';

export { buildNavigation, flattenNavigation, holds, toResolvedNavigation } from './build-navigation.js';
export type {
  NavigationDiagnostic,
  NavigationDiagnosticCode,
  NavigationEnv,
  NavigationGroupNode,
  NavigationItemNode,
  NavigationNode,
  NavigationPrincipal,
  NavigationTree,
} from './build-navigation.js';

export { PageFrame } from './PageFrame.js';
export type { PageFrameProps } from './PageFrame.js';
export { TEMPLATE_BY_PAGE_TYPE, isFramedByShell, skeletonFor, templateFor } from './page-frame-model.js';
export type { PageTemplateVariant, SkeletonShape } from './page-frame-model.js';
