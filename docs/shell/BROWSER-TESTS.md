# PLT-W1-62 — the browser conformance run of the app shell

Owner: Foundation Shell (workstream E). Companion of `packages/foundation-shell/docs/shell/CONTRACT.md`.
Last updated: 2026-10-21. Language: English (the user-facing copy of the shell is in the i18n
catalogue, DE first).

This document says what the browser run of the app shell proves, how it is run, and what it could
**not** prove. The code is the truth: the commands in §2 are the commands that produced the
results in §7.

## 1. What the run is

The shell is the frame every product page sits in: the header, the navigation, the company
switcher, the notifications bell, the breadcrumbs, the mobile navigation, the offline banner,
the session-expired modal and the keyboard-shortcut framework. A defect in the frame is a defect
in every screen of every product, so the frame is checked against a real browser and the real
accessibility engine, not against a storybook.

The run is a **conformance run**, not a snapshot test: it drives the real components in a real
Chromium, in the real states, and asserts what a user would see. The engine is axe-core, the
same engine the design system is checked with.

Four acceptance areas are covered:

| Area | What must hold | Spec |
|---|---|---|
| **J1** navigation | the navigation reflects the gateway bootstrap; a product the actor may not enter is absent from the DOM, not hidden | `shell-navigation.spec.mjs` |
| **J2** company switcher | the switcher shows exactly the companies the actor may see, refuses a company the actor is not a member of, and a switch re-propagates theme, locale and capabilities without a reload | `shell-company-switch.spec.mjs` |
| **J3** session and outage | a 401 opens the session-expired modal and sends the actor to the login page; an unreachable platform host shows the offline banner and the shell stays usable | `shell-session-offline.spec.mjs` |
| **J4** shortcuts | the framework registers the chords, the help dialog lists them, and a chord fires on every page template | `shell-shortcuts.spec.mjs` |

Around them: `shell-accessibility.spec.mjs` (roles, names, relationships, focus order, axe),
`shell-components.spec.mjs` (the contract's per-component test lists, driven in the browser),
`shell-states.spec.mjs` (the states of the frame and the next action in each of them) and
`shell-responsive.spec.mjs` (320 px, 200 % zoom, RTL, forced colours, reduced motion).

## 2. How to run it

```bash
# the whole browser run (builds the harness, serves it, runs the specs, stops the server)
timeout 900 scripts/truth/heavy.sh --class browser --label PLT-W1-62:e2e -- \
  node packages/foundation-shell/tests/shell/browser/run-e2e.mjs

# one spec only
timeout 900 scripts/truth/heavy.sh --class browser --label PLT-W1-62:e2e -- \
  node packages/foundation-shell/tests/shell/browser/run-e2e.mjs shell-shortcuts.spec.mjs

# the pure logic (no browser)
node --test packages/foundation-shell/tests/shell/*.test.mjs
```

`run-e2e.mjs` takes the spec paths as optional file filters, so it is also the command the gate
is meant to call (`scripts/truth/config.json` has no `commands.e2e` today — see
`docs/gaps/PLT-W1-62.md`).

The unit tests cover the pure logic that the browser cannot reach directly: the chord grammar
(`shortcutChord.ts`), the company selection model (`companySelection.ts`), the formatting
helpers (`format.ts`) and the shortcut registry (`shortcutRegistry.ts`).

## 3. The harness

`packages/foundation-shell/tests/shell/browser/` holds the harness. It is a **fixture, not a
service mock**: it proves how the shell reacts to a bootstrap, to a company switch, to a 401 and
to a dead platform host.

| File | What it does |
|---|---|
| `build.mjs` | bundles the harness page with esbuild (the workspace's esbuild, resolved from the pnpm store) |
| `server.mjs` | serves the built page and answers `/api/platform/health`, `/api/platform/orders` and `/login` |
| `harness.mjs` | mounts the real shell components and exposes `window.__shell` (state and actions) |
| `fixtures.mjs` | the bootstrap: the actor, the companies, the products, the navigation, the breadcrumbs, the inbox |
| `i18n/harness-messages.mjs` | the German and English labels of the bootstrap's content — a translation catalogue, not code |
| `spec-helpers.mjs` | the thin helpers: open the shell, read the state, run axe, take a screenshot, walk the focus order |
| `playwright.config.mjs`, `pw.mjs`, `tools.mjs` | the Playwright wiring and the resolution of the workspace's Playwright, esbuild and axe-core |
| `foundation-ui-shim.mjs` | binds the design system's primitives through its **sub-path** modules, because the barrel exports `Stepper` twice and is therefore not valid ESM (cross-job request CJ-0001) |

The harness mounts the real components: `AppShell`, `Topbar`, `Sidebar`, `Breadcrumbs`,
`CompanySwitcher`, `ProductSwitcher`, `MobileNav` and the shell's own components from
`src/shell/`. It never re-implements them.

`window.__shell` exposes the state the specs read (`state()`, `shortcuts()`, `text()`) and the
actions they drive (`expireSession()`, `clearExpired()`, `expireServerSession()`,
`setConnectivity()`, `setPlatformOutage()`, `probePlatform()`, `setRoute()`, `setDirection()`,
`setProbeMounted()`, `setUnread()`, `setInbox()`, `setFrameError()`, `setModuleMode()`).

The three state drivers of TASK-0004 are the ones a product needs to reach the states the shell
owns: `setInbox('full' | 'empty' | 'loading')` drives the notification centre, `setFrameError()`
drives a module that fails to render, and `setModuleMode('loading')` drives a module whose chunk
is still on its way. Every one of them is a state the actor can reach — the run never invents
one.

### One deliberate deviation

The behaviour layer's delegated click handler toggles every overlay that declares
`data-ottili-controls` in the *capture* phase, before the component's own React handler runs.
The switchers and the mobile-nav toggle in `src/switchers.tsx` and `src/AppShell.tsx` toggle
again in their own handler, so their menus open and close in the same click. The harness
reverts the delegated action for exactly those three controls
(`[data-switcher="company"]`, `[data-switcher="product"]`, `.shell-nav-toggle`), which leaves the
component's own handler as the single owner of the toggle. This is a workaround for a defect in
another job's paths (CJ-0007); the shell's own disclosures use the correct pattern
(`src/shell/overlayOpen.ts`) and are not worked around.

## 4. The keyboard map

The chords are declared in the `Mod+…` notation; `Mod` is `meta` on macOS and `ctrl`
everywhere. The help dialog shows the platform's own spelling (`Ctrl+K` on Linux).

| Chord | Action | Registered by | Proven by |
|---|---|---|---|
| `Mod+K` | the command palette | `ShellShortcutProvider` | `shell-shortcuts.spec.mjs` (registered, listed, does not fire while typing) |
| `Mod+?` | the help dialog | `ShellShortcutProvider` | `shell-shortcuts.spec.mjs` (fires on every page template) |
| `Mod+Shift+P` | the product's own action | `ShellShortcutProvider` | `shell-shortcuts.spec.mjs` |
| `Mod+Alt+S` | a component's own chord | `useShellShortcut` (render-time hook) | `shell-shortcuts.spec.mjs` (fires, and leaves the registry when the component unmounts) |

The rules the run proves around the chords:

- a chord does **not** fire while the actor is typing in a field (`isEditableTarget`),
- the help dialog lists exactly the chords that are registered, each with a name,
- a chord registered through the hook leaves the registry when its component unmounts,
- the trigger of the global search announces its chord with `aria-keyshortcuts`, in the ARIA
  spelling of both platform modifiers (`ariaKeyShortcuts`, unit-tested),
- the `Mod+…` notation, the shift rule and the suppression rule are unit-tested in
  `packages/foundation-shell/tests/shell/shortcutChord.test.mjs` and
  `shortcutRegistry.test.mjs`.

The pointer and focus rules:

| Rule | Proven by |
|---|---|
| the focus order starts at the two skip links and then walks the frame | `shell-accessibility.spec.mjs` |
| a skip link moves the focus into the `main` landmark | `shell-accessibility.spec.mjs` |
| closing a menu returns the focus to the control that opened it | `shell-accessibility.spec.mjs` |
| the session-expired modal takes the focus and gives it back | `shell-states.spec.mjs` |
| every interactive control keeps a 24x24 CSS pixel hit area at 320 pixels | `shell-responsive.spec.mjs` |

## 5. The accessibility run

`shell-accessibility.spec.mjs` runs axe-core over the **real document** in fourteen states —
`default`, `company-switcher`, `product-switcher`, `notifications`, `help-dialog`,
`session-expired`, `offline-banner`, `narrow-viewport`, `account-menu`, `notifications-empty`,
`notifications-loading`, `module-loading`, `module-error` — and fails on any serious or critical
finding that is not named in the allowlist.

`shell-states.spec.mjs` runs the engine a second time over the six states of the frame itself —
`loading`, `empty`, `error`, `forbidden`, `partial`, `success` — and proves for each of them that
the landmarks and the single `h1` survive, that no raw catalogue key reaches the actor, and that
the actor has a next action where a next action belongs.

The allowlist is a tripwire, not a rubber stamp: every entry names the file that owns the
finding and the cross-job request that asks for the repair, and the test *"the known findings
are still real, so the allowlist cannot go stale"* fails as soon as a named finding is
repaired. The list may only shrink.

| Finding | Owner | Request |
|---|---|---|
| `listitem` (serious) | `packages/foundation-shell/src/Sidebar.tsx` | CJ-0006 |
| `aria-required-children` (critical) | `packages/foundation-shell/src/switchers.tsx` | CJ-0008 |
| `aria-required-parent` (critical) | `packages/foundation-shell/src/switchers.tsx` | CJ-0008 |
| `list` (serious) | `packages/foundation-shell/src/switchers.tsx` | CJ-0008 |

The names of the frame are scanned the same way. A name is read out by a screen reader even
when it is not visible, so a name that is a catalogue key is a defect that a scan of the visible
text cannot find. The scan reads every `aria-label`, `aria-labelledby` and `title` of every
state, and the known keys are listed with their owner; the tripwire *"the known raw keys are
still real"* fails as soon as a named key is repaired.

| Name | Owner | Request |
|---|---|---|
| `foundation.navigation.primary` | `packages/foundation-shell/src/Sidebar.tsx` | CJ-0020 |

What is also proven, without axe:

- the landmarks (`banner`, `main`, a labelled `nav`), exactly one `h1` and a page title that
  names the page,
- the names and the relationships of the controls: the switcher is a menu button that owns the
  menu it opens, the bell is a dialog trigger that owns its panel, the current navigation entry
  and the current breadcrumb say so with `aria-current="page"`,
- **no raw catalogue key ever reaches the actor** — the document is scanned for
  `foundation.*` in every state that carries shell copy, and every name of the frame
  (`aria-label`, `aria-labelledby`, `title`) is scanned with it,
- the session-expired modal says its body **once** (a modal that repeats its sentence reads as
  a stutter), and the offline banner has exactly one dismiss control, and it works.

## 6. The environment run

`shell-responsive.spec.mjs` proves the frame in the conditions a user really puts it in:

| Condition | What is proven | Screenshot |
|---|---|---|
| 320 CSS pixels | no horizontal scrollbar, the mobile toggle is visible and keeps a 24x24 target, the closed drawer reports `data-mobile-nav-overlay="false"`, the drawer opens over the page and carries the same navigation as the frame | `shots/responsive-320px.png` |
| 200 % zoom | a 640x400 viewport at `deviceScaleFactor: 2` — the browser's own zoom — still has one `h1`, the navigation and no horizontal scrollbar | `shots/responsive-zoom-200.png` |
| right-to-left | the document direction flips, the rail moves to the other side, the content stays reachable and nothing overflows | `shots/responsive-rtl.png` |
| forced colours | the frame, the focus ring and the text survive; the offline state is never signalled by a colour alone | `shots/responsive-forced-colors.png` |
| reduced motion | nothing in the shell transitions or animates for more than a millisecond | `shots/responsive-reduced-motion.png` |

## 7. The evidence of this pass

| Check | Command | Result |
|---|---|---|
| the browser run, after the last change | `scripts/truth/heavy.sh --class browser --label PLT-W1-62:verify-e2e-2 -- node packages/foundation-shell/tests/shell/browser/run-e2e.mjs` | 104 tests, 104 pass, 0 fail (run `verify-e2e-2.log`) |
| the unit tests, after the last change | `node --test packages/foundation-shell/tests/shell/*.test.mjs` | 78 tests, 78 pass, 0 fail |
| the deliberate break of this pass | the page template asks for a catalogue key that does not exist again | the browser run fails: "the shell never shows a raw catalogue key in any state" (run `verify-break-rawkey.log`); the unit test `catalogue-keys.test.mjs` fails as well |
| the gate | `node scripts/truth/gate.mjs job --job PLT-W1-62 --owned "…" --ui --skip typecheck` | `GATE PASSED` (the `typecheck` step is skipped for the reason in §8) |

The run is 104 tests: 20 accessibility (18 states through axe, the landmarks, the names, the
focus order and the raw-key scan), 24 for the components, 24 for the states of the frame and 36
for the navigation, the switcher, the session, the shortcuts, the performance and the
environment.

The screenshots the run writes are in `.truth/PLT-W1-62/shots/`, the run logs in
`.truth/PLT-W1-62/e2e-run-*.log` and `.truth/PLT-W1-62/verify-*.log`, the Playwright traces in
`.truth/PLT-W1-62/playwright/`.

The six deliberate breaks (each one restored afterwards) are:

1. `companySelection.ts` no longer refuses a foreign company → `companySelection.test.mjs` fails.
2. `shortcutChord.ts` no longer requires the shift key → `shortcutChord.test.mjs` fails.
3. `overlayOpen.ts` toggles a second time after the behaviour layer → the browser run fails in
   the `notifications` state.
4. `NotificationBell.tsx` no longer renders its empty state → `shell-components.spec.mjs` fails.
5. `ShellSessionExpired.tsx` no longer takes the focus → `shell-states.spec.mjs` fails.
6. `ShellGlobalSearch.tsx` shows the Mac glyph on every machine → `shell-components.spec.mjs` fails.
7. `ShellPageTemplate.tsx` asks the catalogue for a key that does not exist again → the browser
   run fails in the raw-key scan, and `catalogue-keys.test.mjs` fails with it.

## 8. What this run could not prove

- The **mouse** cannot reach a row of the company switcher today: the topbar clips the dropdown
  (CJ-0009). The run therefore proves the switch with the keyboard and with a click dispatched
  on the row itself, and it names the defect instead of hiding it.
- The **closed mobile drawer covers the whole page** at 320 pixels (CJ-0010). The run pins the
  state the repair needs and reports the defect.
- The **gate does not run the browser suite**: `scripts/truth/config.json` has no `commands.e2e`,
  so the gate's e2e step is waived and the run is executed by this job instead.
- The **type check of the package** fails with one error in a file this job does not own
  (CJ-0005), so the gate is run with `--skip typecheck`.
- The **design system has no styles** for the shell's own components (CJ-0012), so the panels of
  the shell render unstyled in the screenshots. That is a presentation defect, not a behaviour
  one, and the behaviour is what this run proves.
- The **session-expired modal can be dismissed with Escape** (CJ-0014): the design system's
  dialog has no "not dismissible" mode. The run proves the focus, the name and the re-auth
  path; it cannot prove that the modal blocks, because the blocking lives in another path.
- The **notification inbox's empty state borrows the generic empty title** (CJ-0015): the copy
  belongs to the catalogue, so the run can only prove that a state is shown, not that it is the
  best wording.
- The **topbar's search field shows the Mac glyph on every platform** (CJ-0016): the shell's own
  search trigger follows the platform, the topbar's field does not. The harness passes the
  platform's spelling, so the screenshots of this job are right.

The complete list with the measurements is in `docs/gaps/PLT-W1-62.md`.
