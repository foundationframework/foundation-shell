'use client';
// @ottili/foundation-shell — subpath "./shell"
//
// Shell primitives owned by PLT-W1-62: the frame-level pieces the topbar and the module frame
// need that are not already in this package's flat `index.ts`. Named exports only, per the
// project's ch. 14 rule (never `export *`); each entry re-exports exactly one module so a
// consumer can tree-shake a single primitive without pulling the whole shell family.
//
// Every region here is a slot — no HQ/LD3/Rooke/Console content is baked in (ch. 53), and no
// browser API is touched at import time (ch. 56, SSR-safe).

export { ShellErrorBoundary, useFrameError} from './ShellErrorBoundary.js';
export { ShellModuleFrame, lazyModule, lazy} from './ShellModuleFrame.js';
export { ShellBreadcrumbs} from './ShellBreadcrumbs.js';
export { NotificationBell} from './NotificationBell.js';
export { ShellUserMenu} from './ShellUserMenu.js';
export { ShellGlobalSearch} from './ShellGlobalSearch.js';
export { ShellShortcutProvider, useShellShortcut, useShellShortcuts} from './ShellShortcutProvider.js';
export { ShellCommandProvider, useShellCommand, useShellCommands} from './ShellCommandProvider.js';
export { ShellCommandPalette, DEFAULT_COMMAND_PALETTE_ID} from './ShellCommandPalette.js';
export { createCommandRegistry, matchCommands, commandForResult, COMMAND_RESULT_PREFIX} from './commandRegistry.js';
export type { ShellCommandAction, ShellCommandRegistry} from './commandRegistry.js';
export type { ShellCommandProviderProps} from './ShellCommandProvider.js';
export type { ShellCommandPaletteProps} from './ShellCommandPalette.js';
export { ShellSessionExpired, useSessionExpired} from './ShellSessionExpired.js';
export { ShellStatusBanner} from './ShellStatusBanner.js';
export { ShellPageTemplate } from './ShellPageTemplate.js';
// PLT-W1-62 — the pure logic the shell's own components and the conformance run share. They
// are exported so a product that builds its own topbar (a native shell, a kiosk) binds the
// same chord grammar and the same company rules instead of re-implementing them.
export { chordMatches, describeChord, formatChord, isEditableTarget, isMacUserAgent, parseChord } from './shortcutChord.js';
export { mergeShortcuts, releaseRegistration } from './shortcutRegistry.js';
export { useOverlayOpen } from './overlayOpen.js';
export { intersectCapabilities, pickCompany, resolveCompanySelection } from './companySelection.js';
export { formatCount, formatRelativeTime, formatUnreadCount, truncateLabel } from './format.js';
export { resolveInboxState } from './inboxState.js';
// PLT-W1-62 — types barrel. The authoritative contract companion cited by docs/shell/CONTRACT.md.
export type {
  ShellErrorBoundaryLabels,
  ShellErrorBoundaryProps,
  ModuleFrameLabels,
  ShellModuleFrameProps,
  ShellBreadcrumbsProps,
  BreadcrumbItem,
  NotificationBellLabels,
  NotificationBellProps,
  ShellInboxSnapshot,
  ShellUserMenuLabels,
  ShellUserMenuProps,
  ShellGlobalSearchLabels,
  ShellGlobalSearchProps,
  ShellShortcut,
  ShellShortcutProviderProps,
  ShellShortcutRegistration,
  ShellSessionExpiredLabels,
  ShellSessionExpiredProps,
  ShellStatusBannerLabels,
  ShellConnectivity,
  ShellStatusBannerProps,
  ShellPageTemplateProps,
  ShellPageVariant,
  ChordEvent,
  ParsedChord,
  CapabilityMap,
  CompanyCandidate,
  CompanyOption,
  CompanyPick,
  CompanyPickOutcome,
  CompanySelection,
} from './types.js';
