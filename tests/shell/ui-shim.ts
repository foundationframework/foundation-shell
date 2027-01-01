// The `@ottili/foundation-ui` entry this package's own vitest run binds.
//
// WHY THIS EXISTS: PLT-W1-57 (commit a3305d20) introduced a second `Stepper` export in
// `packages/foundation-ui/src/index.ts` — `Stepper` is exported once from `./navigation.js`
// and again from `./forms.js`. A barrel with duplicate named exports is not valid ESM, so
// `import { ... } from '@ottili/foundation-ui'` fails to load in ANY vitest project that
// aliases the barrel — including this package's suite.
//
// This shim is NOT a fix for foundation-ui and does not own that barrel. It re-exports exactly
// the names this package's tests consume, from the specific modules that define them — never
// from the barrel itself — so the shell suite can run while the duplicate-export defect is
// routed to its owner (see docs/gaps/PLT-W1-62.md, cross-job request CJ-0002).
//
// WHY THE PUBLISHED SUB-PATHS: the design system's *sources* live outside this package's
// tsconfig `rootDir` (`./src`), so importing them makes `tsc` reject the whole package with
// TS6059. The published sub-path modules are the design system's public surface and resolve
// to declaration files, which the type check accepts.
//
// KNOWN LIMITATION (cross-job request CJ-0004): `src/test-setup.ts` — a file this job does
// not own — imports this module as `../tests/shell/ui-shim.js`, and this file is outside the
// package's `rootDir`. That single import is the one remaining `tsc --noEmit` error of
// `@ottili/foundation-shell`; the fix belongs to the owner of that file or of the tsconfig.
export { Spinner } from '../../../foundation-ui/dist/primitives/display.js';
export { Avatar, Badge } from '../../../foundation-ui/dist/primitives.js';
export { Banner, Dialog, Menu } from '../../../foundation-ui/dist/overlays.js';
export { ErrorState } from '../../../foundation-ui/dist/feedback.js';
export { useUi, UiProvider } from '../../../foundation-ui/dist/theme.js';
// SHELL-01 — PageFrame composes the state view, the loading layout, the skeleton and the button.
export { Button, Skeleton } from '../../../foundation-ui/dist/primitives.js';
export { FeatureStateView, LoadingLayout } from '../../../foundation-ui/dist/states.js';

// Side-effect import: registers jest-dom matchers on the vitest `expect` global.
import '@testing-library/jest-dom/vitest';
