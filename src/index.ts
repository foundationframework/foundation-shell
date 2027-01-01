'use client';
// @ottili/foundation-shell — subpath "."
//
// Blueprint ch. 42 — Shell family / ch. 53 ownership. The domain-free navigation and frame
// primitives: AppShell lays out the regions; Topbar carries branding, switchers and global
// actions; the Sidebar renders a resolved navigation tree; the company/product switchers use
// this repo's foundation-core `planCompanySwitch`; Breadcrumbs render the page-context trail;
// the Right Rail carries a record's inspector modes (ch. 43); QuickCreate opens a searchable
// create surface wired to foundation-command's ranking; and MobileNav/NavigationGroup/Steps/
// VerticalTabs are the narrow-viewport and wiring navigation family (SoT §47.4).
// Every region here is a slot — no HQ/LD3/Rooke/Console content is baked in (ch. 53). Named
// exports only, per the project's ch. 14 rule (never `export *`).

// Customer-visible defaults route through the `@ottili/foundation-design/messages` catalogue via
// `useUi().translate` (ch. 57); `labels` on each component still overrides per-surface.
export { AppShell, useSidebarCollapse } from './AppShell.js';
export type { AppShellProps } from './AppShell.js';

export { ContentArea } from './ContentArea.js';
export type { ContentAreaProps, ContentWidth, ContentScroll } from './ContentArea.js';

export { Topbar, Brand } from './Topbar.js';
export type { TopbarProps, BrandProps } from './Topbar.js';

export { ShellSidebar, buildTree } from './Sidebar.js';
export type { ShellSidebarProps } from './Sidebar.js';

export { Breadcrumbs } from './Breadcrumbs.js';
export type { BreadcrumbsProps } from './Breadcrumbs.js';

export { CompanySwitcher, ProductSwitcher } from './switchers.js';
export type {
  CompanySwitcherProps,
  CompanySwitcherLabels,
  ProductSwitcherProps,
} from './switchers.js';

export { RightRail, useRightRail } from './RightRail.js';
export type {
  RightRailMode,
  RightRailModeId,
  RightRailLabels,
  RightRailProps,
  UseRightRailResult,
} from './RightRail.js';

export { QuickCreate } from './QuickCreate.js';
export type { QuickCreateEntry, QuickCreateLabels, QuickCreateProps } from './QuickCreate.js';

export { MobileNav } from './navigation/MobileNav.js';
export type { MobileNavItem, MobileNavProps, MobileNavSlots } from './navigation/MobileNav.js';

export { NavigationGroup } from './navigation/NavigationGroup.js';
export type { NavigationGroupProps } from './navigation/NavigationGroup.js';

export { Steps } from './navigation/Steps.js';
export type { Step, StepsProps } from './navigation/Steps.js';

export { VerticalTabs } from './navigation/VerticalTabs.js';
export type { VerticalTab, VerticalTabsProps } from './navigation/VerticalTabs.js';

export type {
  CompanySummary,
  ProductSummary,
  ShellLayout,
  SidebarMode,
  BreadcrumbItem,
  ShellLabels,
} from './types.js';

export { attachShell } from './attach.js';
// PLT-W1-62 — shell primitives subpath. Re-exported here so the flat barrel and the subpath
// barrel stay in sync; consumers may import from either.
export {
  ShellErrorBoundary,
  useFrameError,
  ShellModuleFrame,
  lazyModule,
  ShellBreadcrumbs,
  NotificationBell,
  ShellUserMenu,
  ShellGlobalSearch,
  ShellShortcutProvider,
  useShellShortcut,
  useShellShortcuts,
  ShellCommandProvider,
  useShellCommand,
  useShellCommands,
  ShellCommandPalette,
  DEFAULT_COMMAND_PALETTE_ID,
  createCommandRegistry,
  matchCommands,
  commandForResult,
  COMMAND_RESULT_PREFIX,
  ShellSessionExpired,
  useSessionExpired,
  ShellStatusBanner,
  ShellPageTemplate,
} from './shell/index.js';
export type {
  ShellErrorBoundaryLabels,
  ModuleFrameLabels,
  ShellBreadcrumbsProps,
  NotificationBellLabels,
  ShellUserMenuLabels,
  ShellGlobalSearchLabels,
  ShellShortcut,
  ShellCommandAction,
  ShellCommandRegistry,
  ShellCommandProviderProps,
  ShellCommandPaletteProps,
  ShellSessionExpiredLabels,
  ShellStatusBannerLabels,
  ShellConnectivity,
  ShellPageTemplateProps,
  ShellPageVariant,
} from './shell/index.js';

export type { AttachOptions } from './attach.js';


// Chrome components from the design: the account, brand, create and collapse controls, and the
// shell user card. Added alongside the exports above, which stay unchanged. `NotificationBell` is
// not repeated here because it is already exported from `./shell/index.js` above.
export {
  AccountButton,
  BrandPanel,
  CreateButton,
  ShellUserCard,
  SidebarCollapseButton,
} from './chrome.js';
export type {
  AccountButtonProps,
  BrandPanelProps,
  CreateButtonProps,
  ShellUserCardProps,
  SidebarCollapseButtonProps,
} from './chrome.js';
