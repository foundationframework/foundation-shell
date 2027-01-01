// PLT-W1-62 — the foundation-ui entry the browser harness binds.
//
// `@ottili/foundation-ui`'s barrel exports `Stepper` twice — once from `./forms.js` and once
// from `./navigation.js` — so the module is not valid ESM and every bundler rejects it. The
// shell and the harness therefore bind the primitives from the sub-path modules, which are
// valid, through this one shim.
//
// The names below are exactly the ones the shell and the harness use; nothing else of the
// design system is in the browser run's surface. The duplicate export is another package's
// defect and is recorded as a cross-job request in `docs/gaps/PLT-W1-62.md`; when the barrel
// is repaired this shim is deleted and the bare specifier is used again.

export { Avatar, Badge, Spinner } from '@ottili/foundation-ui/primitives';
export { Banner, Dialog, Menu } from '@ottili/foundation-ui/overlays';
export { ErrorState } from '@ottili/foundation-ui/feedback';
export { UiProvider, themeStyleElement, useHeadingLevel, useUi } from '@ottili/foundation-ui/theme';
export { HelpPanel, createDocsIndex } from '@ottili/foundation-ui/help';
