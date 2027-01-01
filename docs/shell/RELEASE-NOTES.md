# Release notes — the shell primitives

The changelog of `@ottili/foundation-shell/shell`. The repository has no changeset tooling, so
the entry lives here; every change to `src/shell/**` gets a line in the next release section.

## 2.0.0-alpha.2 — 2026-10-21 (PLT-W1-62, TASK-0005 and TASK-0006)

### Added
- `tests/shell/bundle-measure.mjs` — the bundle measurement of the shell's published surface
  (esbuild metafile, React and the design system external).
- `tests/shell/bundle-budget.json` — the recorded measurement and the budget (the measurement
  plus 15 %).
- `tests/shell/bundle-budget.test.mjs` — the bundle budget per entry point, enforced; the
  guard is proved armed, the tree shaking of the barrel is proved, and the bundle is proved
  free of a framework.
- `tests/shell/measure-bundle.mjs` — re-records the budget (`--update`).
- `tests/shell/packaging.test.mjs` — the tarball content, the exports map, the resolution of
  the type declarations for an ESM and a TypeScript consumer, and the peer dependency ranges.
- `tests/shell/performance-budget.mjs` and `tests/shell/performance-budget.test.mjs` — the one
  place that says what the shell may cost, and the test that keeps the published README, the
  browser run and the bundle budget in agreement.
- `tests/shell/browser/perf-harness.mjs` and `tests/shell/browser/perf.html` — the performance
  page: the shell with the largest supported data size, with the listeners and the observers
  instrumented before the first mount.
- `tests/shell/browser/harness-states.mjs` — the states only the conformance run needs (a
  busy session, an invalid search field, a deep trail), so the harness does not grow with
  every new state.
- `src/shell/tests/e2e/shell-performance.spec.mjs` — the render cost of 10,000 rows measured
  with the Performance API, the proof that the render is not quadratic, and 200 mount/unmount
  cycles with the heap, the listeners and the observers.
- `src/shell/README.md` — when to use which component, the API in brief, the accessibility
  notes, an example and the performance budget.
- Five more states in the axe run (eighteen states in total): the disabled and busy session, the invalid search field,
  the collapsed trail, the forced colours and the reduced motion.
- `tests/shell/performance-measurement.json` and `tests/shell/measure-performance.mjs` — the
  committed record of the last browser run (the render of 10,000 rows, the heap growth, the
  listeners and the observers) and the script that re-records it (`--update`).
- `tests/shell/catalogue-keys.test.mjs` — every key the shell asks the catalogue for exists, in
  English and in German. The guard is proved armed against a key the catalogue does not have.
- `tests/shell/readme.test.mjs` — the readme against the code: the components it names, the
  functions it names, the way the copy is supplied and the catalogue keys it quotes.
- `tests/shell/public-api.test.mjs` — the public surface of the shell: every export the
  contract declares is exported by the `./shell` barrel, every export of the barrel is
  declared by the contract, no name is public and internal at the same time, every name the
  contract calls internal exists in the sources, and every type of the authoritative type
  companion is exported. The flat barrel of the package is watched as well: the names it does
  not carry are the cross-job request CJ-0023, and the request fails when the owner of the file
  repairs it. The guard is proved armed against the state of the tree before this pass.

### Fixed
- **The session modal could not take the focus.** `ShellSessionExpired` read the first
  focusable element of the dialog and compared it with `undefined`, while
  `querySelector` answers `null` — the comparison never held, so the focus stayed on the page
  behind the modal and the actor typed into a page they could no longer see. The comparison
  is `null` now, and the type error the comparison hid (`TS18047`) is gone.
- **The harness held the same key twice.** The state of the shell named `unread` twice; the
  second one was ignored by the runtime, and the bundler warned about it in every browser run.
- **The page's region carried a raw catalogue key.** `ShellPageTemplate` asked the catalogue
  for `foundation.navigation.page_<variant>` — a key nobody published, in any locale. A missing
  key is answered with the key itself, so every product page of the platform carried
  `aria-label="foundation.navigation.page_list"` in the DOM: a raw key in a name that a screen
  reader reads out. The region is named after the page now — the title of the page — and falls
  back to the catalogue's name for the main content when the title is not a plain string. The
  catalogue request for the six per-variant keys is cross-job request CJ-0019.
- **The name of the page's content row was prohibited.** The label was on a `<div>` without a
  role, where an `aria-label` is prohibited (axe: `aria-prohibited-attr`, serious) and ignored
  by the assistive technology. The region of the page carries the name now, and the content row
  carries none.
- **The English defaults were dead code, and a missing catalogue key reached the DOM.** Every
  component built its copy as `{ ...DEFAULT_LABELS, ...labels, key: labels?.key ?? translate(…) }`,
  and the `??` chain always won: `translate` answers a key it does not know with the key itself,
  so the default was never reachable and a key the catalogue does not have ended up in an
  `aria-label` — a raw key that a screen reader reads out. One resolver (`src/shell/labels.ts`)
  owns the order now: the `labels` prop, then the catalogue, then the English default. A
  catalogue that answers with the key itself is treated as a catalogue without an entry, and the
  default answers instead of the key.
- **The chords were not suppressed while a modal was open.** The rule looked for
  `[data-modal="true"]`, an attribute that no element of the platform carries: the design
  system's modal dialog is `[aria-modal="true"]` inside a layer that carries `hidden` while the
  dialog is closed. The rule therefore never fired, and a chord opened the command palette
  underneath an open modal. The check reads the document and not the focused element — a modal
  that took the focus away still owns the keys.
- **A chord fired while a modifier it did not name was held.** `Mod+K` ran its action on
  Ctrl+Shift+K and on Ctrl+Alt+K. A chord fires now only when the modifiers it names are the
  modifiers that are held; a character that carries its own shift state (`?`, `!`) is the
  exception, because the character *is* the shifted key.
- **A generated id did not survive a hydration.** The bell and the account menu named
  themselves with `Math.random()`, so the server rendered one id and the browser another: the
  trigger pointed at a panel that did not exist. The ids come from React's `useId` now
  (`src/shell/elementId.ts`), sanitised into a legal CSS identifier.
- **Two session modals on one page shared one id.** The dialog carried a constant id, so the
  second modal's label pointed at the first modal's title. The id is generated per instance.
- **`useShellShortcut` warned on every mount.** The comment said "warn once"; the code warned
  again for every chord that changed. The warning is once per component now.
- **The catalogue-key guard stopped seeing the keys.** The guard read the call sites of
  `translate(…)`; the components ask the catalogue through the resolver now, and the guard would
  have passed without ever looking. It reads the resolver, the call sites and every catalogue key
  the sources hold, and it is proved armed against a key the catalogue does not have.
- **The contract promised an export the barrel did not ship.** `docs/shell/CONTRACT.md` § 13.1
  declared `lazy` public for `ShellModuleFrame`, and the `./shell` barrel did not export it: a
  consumer that followed the contract wrote
  `import { lazy } from '@ottili/foundation-shell/shell'` and got a compile error. The barrel
  exports it now.
- **The type companion declared types that no consumer could name.** `src/shell/types.ts` is the
  authoritative companion of the contract, and it declared `ChordEvent`, `ParsedChord`,
  `CapabilityMap`, `CompanyCandidate`, `CompanyOption`, `CompanyPick`, `CompanyPickOutcome` and
  `CompanySelection` — the shapes the public `chordMatches`, `resolveCompanySelection` and
  `pickCompany` speak in. The barrel did not export them, so a consumer that called a public
  function could not type what it got back. The barrel exports them now.
- **The barrel exported names the contract never declared.** `useOverlayOpen`,
  `ShellInboxSnapshot` and `ShellShortcutRegistration` were public without being documented, so
  a consumer could not know whether they may change. The contract declares them now.
- **The contract contradicted itself over `parseChord`.** § 13.1 listed it among the public
  helpers of the `./shell` subpath, § 9.8 and § 13.2 listed it among the internal names. A
  reader could not tell whether the grammar of the chords may change without notice. It is
  public, and it is public only.
- **The contract called a function internal that has never existed.** § 9.8 and § 13.2 named
  `isTypingTarget` as an internal name of the shortcut framework. No source of the package
  holds that name; the function is `isEditableTarget`, and it is public. The contract names
  what the code holds now.

### Removed
- **The labels that no surface rendered.** `NotificationBellLabels` carried `open`, `close` and
  `loadMore`, `ShellUserMenuLabels` carried `open` and `close`, `ShellGlobalSearchLabels` carried
  `label` and `placeholder`, and `ShellStatusBannerLabels` carried `dismiss` — none of them was
  ever rendered, so a product that set one saw no effect. The members are gone; the copy the
  components do render comes from the catalogue, in the locale of the actor. **Breaking** for a
  consumer that passed one of them: drop the key, the type no longer has it.

### Changed
- `resolveCompanySelection` takes the sentence that is announced for a company the actor may not
  enter as its fourth argument. The reason is a user-facing string — it is announced through
  `aria-describedby` — and the model used to hard-code an English one. The English sentence is
  the fallback for the case where the caller supplies none.
- Three documents that contradicted the code now describe the code: the rule of
  `resolveInboxState` (a snapshot that does not use the `loaded` flag is trusted; only
  `loaded: false` means "still loading"), the example of `formatCount` (it takes both forms of
  the noun) and the hook `useSessionExpired` (it holds the modal's state; it subscribes to
  nothing, because the gateway's transport is the product's).
- The browser build now produces two pages: the harness and the performance page.
- The Chromium of the run is started with `--enable-precise-memory-info`, because the heap
  measurement needs the exact numbers and not the bucketed ones.
- The readme publishes the measurements of the last run and says what the memory budget really
  is: the listeners of the framework stay on the container, so the budget is that the cycles do
  not add one. The unit test ties the readme to the committed record and to the enforced bundle
  budget, so a number in the readme cannot be a number that no run produced.
