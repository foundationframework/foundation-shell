'use client';
// @ottili/foundation-shell — subpath "./shell/types"
//
// PLT-W1-62 — authoritative type companion for `docs/shell/CONTRACT.md`. Every public prop,
// label set and enum the shell primitives export is re-exported here from its defining module
// so a consumer can import one types barrel instead of N component files (ch. 14: named
// exports only, never `export *` from a module that is not this file). Components keep their
// own interface declarations; this file is the single entry point for the *shape* of the
// contract and is the file CONTRACT.md cites.
//
// SSR-safe: types only, no runtime, no browser API.

export type { ShellErrorBoundaryLabels } from './ShellErrorBoundary.js';
export type { ShellErrorBoundaryProps } from './ShellErrorBoundary.js';

export type { ModuleFrameLabels } from './ShellModuleFrame.js';
export type { ShellModuleFrameProps } from './ShellModuleFrame.js';

export type { ShellBreadcrumbsProps } from './ShellBreadcrumbs.js';
export type { BreadcrumbItem } from './ShellBreadcrumbs.js';

export type { NotificationBellLabels, NotificationBellProps, ShellInboxSnapshot } from './NotificationBell.js';

export type { ShellUserMenuLabels, ShellUserMenuProps } from './ShellUserMenu.js';

export type { ShellGlobalSearchLabels, ShellGlobalSearchProps } from './ShellGlobalSearch.js';

export type { ShellShortcut, ShellShortcutProviderProps } from './ShellShortcutProvider.js';

export type { ShellShortcutRegistration } from './shortcutRegistry.js';

export type { ShellSessionExpiredLabels, ShellSessionExpiredProps } from './ShellSessionExpired.js';

export type { ShellStatusBannerLabels, ShellConnectivity, ShellStatusBannerProps } from './ShellStatusBanner.js';

export type { ShellPageTemplateProps, ShellPageVariant } from './ShellPageTemplate.js';

export type { ChordEvent, ParsedChord } from './shortcutChord.js';

export type {
  CapabilityMap,
  CompanyCandidate,
  CompanyOption,
  CompanyPick,
  CompanyPickOutcome,
  CompanySelection,
} from './companySelection.js';
