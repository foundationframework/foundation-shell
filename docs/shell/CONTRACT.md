# PLT-W1-62 — Shell Component Contract

Owner: Foundation Shell (workstream E). Authoritative companion: `packages/foundation-shell/src/shell/types.ts`.
Status: REVIEW — reviewed by reviewers, derived from the implemented `.tsx` files.
Last updated: 2026-10-16. Language: English (i18n keys are DE-first in `@ottili/foundation-design/messages`).
## 0. How to read this document

Every component below lists, in this order: **public props** (with defaults and controlled/uncontrolled usage),
**events/slots/composition**, **refs**, **polymorphism**, **design tokens consumed**, **accessibility contract**
(roles, ARIA, full keyboard map, focus order, live regions, target sizes, forced-colour/reduced-motion behaviour,
RTL-safe logical CSS), **internationalisation** (no hard-coded text; `Intl` for dates/numbers/currency),
and **versioning** (public API surface, internal surface, changeset rule).

Reviewers derive the test list from §1 of each component: every bullet in the keyboard map and every state
named in "States" is one test case. A component with no test list is not done.
## 1. Cross-cutting rules

- **SSR-safe.** No `window`/`document` at import time, no module-load side effects, tree-shakeable named exports
  only (never `export *`), no global state. `useEffect`-guarded listeners only. A generated id comes from React's
  `useId` (`src/shell/elementId.ts`), so the server and the browser agree on it — a random id does not survive a
  hydration, and a control that points at an id the server never rendered controls nothing.
- **i18n.** Every user-facing string goes through `useUi().translate(key)` against the foundation catalogue.
  Keys are identical in `de.json` and `en.json`. One resolver (`src/shell/labels.ts`) owns the order for every
  component: the `labels` prop wins, the catalogue comes next, and the English default is the last resort. A
  catalogue that answers with the key itself has no entry, so the default is used instead of the key — a raw key
  in an `aria-label` is read out by a screen reader.
- **Tokens.** No raw hex/em/rem in markup. Each component lists the token roles it consumes; CSS variables are
  emitted by `@ottili/foundation-design`'s `buildTokenSet()` (see `tokens.ts`).
- **Accessibility.** WCAG 2.2 AA. Minimum target 24×24 px for every interactive control. Visible focus ring on
  every keyboard-focusable element. One `h1` per screen (enforced by `ShellPageTemplate`). Live regions announce
  state changes without moving focus.
- **Polymorphism.** Where a prop accepts "either a key or a resolved string", the key wins when both are absent
  and the string is used as a last-resort fallback (never surfaced as a raw key).
## 2. Design tokens consumed

Each entry names the token *roles* (from `tokens.ts`) the component reads at runtime via CSS variables.
Colour: `--surface-background`, `--surface-foreground`, `--border-default`, `--border-subtle`,
`--accent-*` (product accent), `--status-*` (informative/warning/danger/neutral), `--focus-ring`.
Spacing: `--space-xs/s/m/l/xl`, `--space-block`. Typography: `--text-*` roles; line lengths capped by
`--layout-content-max`. Radius: `--radius-sm/md/lg`. Elevation: `--elevation-1/2/3`. Motion: `--motion-*`
roles; all motion is honoured through `prefers-reduced-motion` (the token set exposes `--motion-reduce`).
Density: `--density-compact/comfortable`. All are logical properties (`inline-start`, `block-start`, `margin-inline`,
`padding-inline`) so the shell is RTL-safe without per-component overrides.
## 3. ShellErrorBoundary — module frame error boundary

Source: `src/shell/ShellErrorBoundary.tsx`. Public API: `ShellErrorBoundary` (class), `useFrameError` (hook),
`ShellErrorBoundaryLabels` (type). Re-exported from `./shell/index.js` and the package `.` barrel.

### 3.1 Public props

| Prop | Type | Default | Controlled / uncontrolled |
|---|---|---|---|
| `children` | `ReactNode` | required | uncontrolled slot |
| `frameName` | `string` | required | controlled (identity of the frame) |
| `onRetry` | `() => void` | undefined | controlled callback |
| `labels` | `Partial<ShellErrorBoundaryLabels>` | English defaults | controlled override |
| `className` | `string` | undefined | controlled |

`ShellErrorBoundaryLabels`: `heading`, `body`, `retry` — all `string`, English defaults as in the source.

### 3.2 Events / slots / composition

- Slot: `children` is the module frame rendered inside the boundary.
- Event: `onRetry` fires on the retry button click; the parent re-mounts the frame on success.
- Composition: the boundary is a *wrapper*, never a leaf — it must wrap exactly one module frame.

### 3.3 Refs

None. The class component exposes no `forwardedRef`; the fallback button is internal.

### 3.4 Polymorphism

None. The boundary is a single concrete type; the hook `useFrameError` is the alternative for callers that
need a function-component form.

### 3.5 Design tokens consumed

Colour: `--surface-background`, `--surface-foreground`, `--border-default`, `--status-danger` (via
`ErrorState`), `--focus-ring`. Spacing: `--space-block`. Elevation: `--elevation-1`. Density: `--density-comfortable`.

### 3.6 Accessibility contract

- **Role.** The fallback region carries `role="alert"` (a live region that announces itself on mount).
- **Keyboard map.** The fallback contains exactly one interactive control, the retry button.
  - `Tab` / `Shift+Tab` — move into and out of the retry button (it is the only focusable in the fallback).
  - `Enter` / `Space` — activate retry.
  - No other keys have effect inside the fallback.
- **Focus order.** On catch, focus stays where it was (React does not move it); the retry button is the next
  `Tab` target. On retry, the boundary re-renders `children` and focus returns to the first focusable in the
  re-mounted frame — the parent owns that restoration.
- **Live regions.** `role="alert"` announces the failure to screen readers without moving focus.
- **Target sizes.** The retry button is styled from `--space-block` and a minimum 24×24 px hit area.
- **Forced colours / reduced motion.** No animation is played; `prefers-reduced-motion` is a no-op here.
- **RTL-safe.** Logical CSS only; no hardcoded `left`/`right`.

### 3.7 Internationalisation

All copy resolves through `useUi().translate` with the `labels` prop as an override. No hard-coded strings.
`ErrorState` receives already-translated `title`/`description`.

### 3.8 Versioning

- Public: `ShellErrorBoundary`, `useFrameError`, `ShellErrorBoundaryLabels`, `ShellErrorBoundaryProps`.
- Internal: `ErrorBoundaryState` (not exported), `handleRetry` (private).
- Breaking changes: any change to `frameName` semantics or the `onRetry` contract is a breaking change
  (changeset entry required); adding an optional prop is not.

### 3.9 Test list

- Renders `children` when no error.
- Renders the fallback (`heading`/`body`) and the retry button when a child throws.
- `onRetry` is called when the retry button is activated with `Enter` and with `Space`.
- `getDerivedStateFromError` recovers when `frameName` changes (props swap).
- `useFrameError` sets and clears an error through `catch`/`reset`.
- The fallback region has `role="alert"` (screen-reader announcement).
## 4. ShellModuleFrame — frame loader with code splitting

Source: `src/shell/ShellModuleFrame.tsx`. Public API: `ShellModuleFrame`, `lazyModule`, `lazy` (re-export of
`React.lazy`), `ModuleFrameLabels` (type). Re-exported from `./shell/index.js` and the package `.` barrel.

### 4.1 Public props

| Prop | Type | Default | Controlled / uncontrolled |
|---|---|---|---|
| `module` | `React.LazyExoticComponent<...> \| null` | required | controlled |
| `moduleProps` | `Record<string, unknown>` | `{}` | controlled |
| `frameName` | `string` | required | controlled |
| `labels` | `Partial<ModuleFrameLabels>` | English defaults | controlled override |
| `fallback` | `ReactNode` | `Spinner` | controlled |
| `onRetry` | `() => void` | undefined | controlled |
| `className` | `string` | undefined | controlled |
| `children` | `ReactNode` | undefined | uncontrolled slot (rendered after the frame) |

`ModuleFrameLabels`: `loading`, `loadingRegionLabel`, `frameLabel` — all `string`.

### 4.2 Events / slots / composition

- Slot: `children` is rendered after the frame chrome, outside the `Suspense`.
- Event: `onRetry` is forwarded to `ShellErrorBoundary`.
- Composition: `module: null` renders **nothing** — no frame chrome, no spinner. That is the code-split contract.

### 4.3 Refs

None. No forwarded ref; the `Suspense` boundary is internal.

### 4.4 Polymorphism

`lazyModule<T>(importer)` is the generic factory; `lazy` is re-exported for route modules that want the raw
`React.lazy`. Both produce the same `React.LazyExoticComponent` shape the frame consumes.

### 4.5 Design tokens consumed

Colour: `--surface-background`, `--surface-foreground`, `--border-default`, `--status-informative` (spinner).
Spacing: `--space-block`. Elevation: `--elevation-1`. Motion: `--motion-spin` (honoured under
`prefers-reduced-motion`). Density: `--density-comfortable`.

### 4.6 Accessibility contract

- **Role.** The frame is a `<section aria-label={frameLabel}>` (a region landmark). The loading state is
  `role="status" aria-live="polite"` with `aria-label` naming the region.
- **Keyboard map.** While loading, no keys have effect (the spinner is not focusable). Once mounted, the frame
  is transparent to the keyboard — it is the module's own controls that respond.
- **Focus order.** The frame does not move focus on mount; the module's first focusable receives it on `Tab`.
- **Live regions.** The loading `role="status"` announces the transition from empty to loading.
- **Target sizes.** The spinner is sized to at least 24×24 px.
- **Forced colours / reduced motion.** The spinner's rotation is cancelled under `prefers-reduced-motion`
  (the token set exposes `--motion-reduce`).
- **RTL-safe.** Logical CSS only.

### 4.7 Internationalisation

`loading`, `loadingRegionLabel` and `frameLabel` resolve through `useUi().translate` with `labels` override.
No hard-coded strings.

### 4.8 Versioning

- Public: `ShellModuleFrame`, `lazyModule`, `lazy`, `ModuleFrameLabels`, `ShellModuleFrameProps`.
- Internal: the spinner default, the `content` memo.
- Breaking changes: changing the `module: null → nothing` contract is breaking (callers rely on it for route
  code splitting); adding an optional prop is not.

### 4.9 Test list

- Renders `null` (no frame chrome) when `module` is `null`.
- Renders the `Suspense` fallback (spinner) while the chunk loads, then the module.
- `moduleProps` are passed through to the mounted module.
- `onRetry` is forwarded to `ShellErrorBoundary` and activates recovery.
- The frame region has `aria-label` equal to `frameLabel`.
- The loading state is `role="status" aria-live="polite"`.
- `lazyModule` returns a `React.LazyExoticComponent` that lazy-loads the importer.
## 5. ShellBreadcrumbs — frame-level breadcrumb landmark

Source: `src/shell/ShellBreadcrumbs.tsx`. Public API: `ShellBreadcrumbs`, `ShellBreadcrumbsProps`,
re-exports `BreadcrumbItem`. Re-exported from `./shell/index.js` and the package `.` barrel.
Delegates all collapse/expansion logic to the existing `Breadcrumbs` (`src/Breadcrumbs.tsx`), which exports
the pure `computeBreadcrumbWindow` for unit testing.

### 5.1 Public props

| Prop | Type | Default | Controlled / uncontrolled |
|---|---|---|---|
| `items` | `readonly BreadcrumbItem[]` | required | controlled |
| `label` | `string` | `translate('foundation.navigation.breadcrumbs')` | controlled |
| `maxItems` | `number` | `4` (delegated) | controlled |
| `expandLabel` | `string` | `translate('foundation.navigation.show_all_breadcrumbs')` | controlled |
| `className` | `string` | undefined | controlled |

`BreadcrumbItem`: `labelKey?`, `label?`, `href?` — all `string`.

### 5.2 Events / slots / composition

- Slot: none; `items` is the data, not a slot.
- Event: the expand control (rendered by `Breadcrumbs`) toggles the collapsed window. `ShellBreadcrumbs`
  itself fires no event — it is a pure wrapper.
- Composition: wraps exactly one `Breadcrumbs`.

### 5.3 Refs

None.

### 5.4 Polymorphism

Each crumb may carry either `labelKey` (translated) or `label` (already-resolved string). When both are absent
the crumb renders empty — the wrapper never surfaces a raw key.

### 5.5 Design tokens consumed

Colour: `--surface-background`, `--surface-foreground`, `--border-default`, `--text-link`, `--focus-ring`.
Typography: `--text-*`. Spacing: `--space-xs`. Density: `--density-comfortable`.

### 5.6 Accessibility contract

- **Role.** `<nav aria-label={label}>` — a navigation landmark with an explicit accessible name.
- **Keyboard map.**
  - `Tab` / `Shift+Tab` — traverse the crumb links in order; the current page is a non-focusable `<span>`.
  - `Enter` / `Space` on the expand control — reveal the full trail.
  - `Arrow Right` / `Arrow Left` — **not mapped**; breadcrumbs are a linear trail, not a roving tab list.
- **Focus order.** Root → intermediate crumbs → current page (not focusable). The expand control is inserted
  between the root and the last two crumbs when collapsed.
- **Live regions.** None. The trail is static context, not a status announcement.
- **Target sizes.** Every crumb link and the expand control are at least 24×24 px hit areas.
- **Forced colours / reduced motion.** No animation; `prefers-reduced-motion` is a no-op.
- **RTL-safe.** Logical CSS; the separator `/` is `aria-hidden` and not relied upon for meaning.

### 5.7 Internationalisation

`label`, `expandLabel` and each crumb's `labelKey` resolve through `useUi().translate`. No hard-coded strings.

### 5.8 Versioning

- Public: `ShellBreadcrumbs`, `ShellBreadcrumbsProps`, `BreadcrumbItem`.
- Internal: the `computeBreadcrumbWindow` helper (exported for testing, not part of the public contract).
- Breaking changes: changing `BreadcrumbItem`'s shape is breaking; adding an optional prop is not.

### 5.9 Test list

- Renders all crumbs when `items.length <= maxItems`.
- Collapses the middle and renders the expand control when `items.length > maxItems`.
- The expand control reveals the full trail on activation.
- The last crumb carries `aria-current="page"`; intermediate crumbs are links.
- The `nav` landmark has `aria-label` equal to `label`.
- `computeBreadcrumbWindow` returns `collapsed: false` for short trails and `collapsed: true` for deep ones.
- A crumb with neither `labelKey` nor `label` renders empty (no raw key leak).
## 6. NotificationBell — notifications bell

Source: `src/shell/NotificationBell.tsx`. Public API: `NotificationBell`, `NotificationBellLabels`,
`NotificationBellProps`. Re-exported from `./shell/index.js` and the package `.` barrel.
The inbox content is foundation-notifications' job; this component owns only the bell affordance, the unread
badge and the anchor.

### 6.1 Public props

| Prop | Type | Default | Controlled / uncontrolled |
|---|---|---|---|
| `snapshot` | `InboxSnapshot` | required | controlled (from the product's controller) |
| `children` | `ReactNode` | required | uncontrolled slot (the dropdown content) |
| `id` | `string` | generated | controlled |
| `labels` | `Partial<NotificationBellLabels>` | English defaults | controlled override |
| `onMarkAllRead` | `() => void` | undefined | controlled |
| `onOpen` | `() => void` | undefined | controlled |
| `onClose` | `() => void` | undefined | controlled |
| `className` | `string` | undefined | controlled |

`NotificationBellLabels`: `label`, `empty`, `loading`, `markAllRead` — all `string`. Every one of them is
rendered: `label` names the trigger and the panel, `empty` and `loading` are the two states the panel can be in
on its own, and `markAllRead` is the header action. `loading` was added in PLT-W1-62 (TASK-0004): without it a
snapshot that is still arriving reads as an empty inbox, and the actor concludes that there is nothing to read.

### 6.2 Events / slots / composition

- Slot: `children` renders inside the dropdown panel.
- Events: `onOpen`/`onClose` fire when the behaviour layer toggles the overlay; `onMarkAllRead` fires on the
  header action.
- Composition: the bell's open/close is wired through the behaviour layer (`openOverlay`/`closeOverlay`/
  `onOverlayChange`), **not** through React state — `aria-expanded` mirrors the behaviour layer's open state.

### 6.3 Refs

None. The panel is found by its id — `useOverlayOpen` reads the DOM, which is the single source of truth for
the open state (ADR-0021).

### 6.4 Polymorphism

The `snapshot` is `foundation-notifications`' `InboxSnapshot`; the bell does not interpret it beyond
`unreadCount` and `items.length`.

### 6.5 Design tokens consumed

Colour: `--surface-background`, `--surface-foreground`, `--border-default`, `--status-informative` (badge),
`--focus-ring`. Spacing: `--space-xs/s/m`. Radius: `--radius-sm/md`. Elevation: `--elevation-2` (panel).
Density: `--density-comfortable`.

### 6.6 Accessibility contract

- **Role.** Trigger: `<button aria-haspopup="dialog" aria-expanded={open} aria-controls={id}>`.
  Panel: `<div role="dialog" aria-label={label}>`.
- **Keyboard map.**
  - `Tab` / `Shift+Tab` — move into the bell, then into the first focusable in the panel; out of the panel
    closes it (the behaviour layer owns Escape-to-close).
  - `Enter` / `Space` on the bell — toggle the panel.
  - `Escape` — close the panel and return focus to the bell (behaviour layer).
  - Inside the panel: `Tab` cycles panel controls only; `Shift+Tab` returns to the bell.
- **Focus order.** Bell trigger → panel controls → (Escape) back to the trigger. Focus is restored to the
  trigger on close by the behaviour layer.
- **Live regions.** The unread badge is a static count, not a live region. The panel's open/close is announced
  by `role="dialog"`, and the panel's body is a `role="status" aria-live="polite"` region, so the content
  announces itself when it changes.
- **States.** The panel renders the `loading` label while the snapshot says it is still loading
  (`loaded === false`), the `empty` label when the snapshot carries no items and does not say it is still
  loading, and the caller's `children` otherwise. A snapshot that is still arriving must never read as an empty
  inbox. The rule is `resolveInboxState` in `src/shell/inboxState.ts`: it is pure, it is unit-tested, and the bell
  only renders what it says. A product that does not use the `loaded` flag at all is trusted: it has already
  resolved its data, and the one promise the snapshot makes is `loaded: false` while the load is running.
- **Target sizes.** The bell button is at least 24×24 px; every panel control is at least 24×24 px.
- **Forced colours / reduced motion.** No animation; `prefers-reduced-motion` is a no-op.
- **RTL-safe.** Logical CSS only.

### 6.7 Internationalisation

All copy resolves through `useUi().translate` with `labels` override. No hard-coded strings.

### 6.8 Versioning

- Public: `NotificationBell`, `NotificationBellLabels`, `NotificationBellProps`, `ShellInboxSnapshot`.
- Internal: the generated id, the `onOverlayChange` subscription.
- Breaking changes: changing the `snapshot` contract or the `onOpen`/`onClose` semantics is breaking;
  adding an optional prop is not.

### 6.9 Test list

- The bell has `aria-expanded` mirroring the behaviour layer's open state.
- Clicking the bell opens the panel; a second click closes it.
- `Escape` closes the panel and returns focus to the bell.
- The unread badge renders the count and caps at `99+`.
- The badge is absent when `unreadCount === 0`.
- `onOpen`/`onClose` fire on toggle.
- `onMarkAllRead` fires when the header action is activated.
- The panel has `role="dialog"` and `aria-label` equal to `label`.
- The empty state renders `empty` when `snapshot.items.length === 0` and the snapshot does not say it is still
  loading.
- The loading state renders `loading` while the snapshot has not loaded.
## 7. ShellUserMenu — account menu

Source: `src/shell/ShellUserMenu.tsx`. Public API: `ShellUserMenu`, `ShellUserMenuLabels`, `ShellUserMenuProps`.
Re-exported from `./shell/index.js` and the package `.` barrel.
The menu itself is a pure slot; this component owns the trigger (avatar + accessible name), the anchor and
the open/close contract.

### 7.1 Public props

| Prop | Type | Default | Controlled / uncontrolled |
|---|---|---|---|
| `actor` | `{ name: string; avatarSrc?: string }` | required | controlled |
| `children` | `ReactNode` | required | uncontrolled slot (the menu rows) |
| `id` | `string` | generated | controlled |
| `labels` | `Partial<ShellUserMenuLabels>` | English defaults | controlled override |
| `onOpen` | `() => void` | undefined | controlled |
| `onClose` | `() => void` | undefined | controlled |
| `className` | `string` | undefined | controlled |

`ShellUserMenuLabels`: `label`, `signedInAs` — all `string`. Both are rendered: `label` names the trigger and
the panel, `signedInAs` introduces the actor in the panel header.

### 7.2 Events / slots / composition

- Slot: `children` renders inside the panel as the menu rows.
- Events: `onOpen`/`onClose` fire when the behaviour layer toggles the overlay.
- Composition: open/close is wired through the behaviour layer, not React state — `aria-expanded` mirrors it.

### 7.3 Refs

None. The panel is found by its id — `useOverlayOpen` reads the DOM, which is the single source of truth for
the open state (ADR-0021).

### 7.4 Polymorphism

The trigger renders an `Avatar` + the actor's name; `avatarSrc` is optional (the `Avatar` falls back to the
initials). The actor object is the only domain-shaped prop and it is deliberately tiny.

### 7.5 Design tokens consumed

Colour: `--surface-background`, `--surface-foreground`, `--border-default`, `--accent-*` (avatar),
`--focus-ring`. Spacing: `--space-xs/s/m`. Radius: `--radius-sm/md`. Elevation: `--elevation-2` (panel).
Density: `--density-comfortable`.

### 7.6 Accessibility contract

- **Role.** Trigger: `<button aria-haspopup="menu" aria-expanded={open} aria-controls={id}>`.
  Panel: `<div role="menu" aria-label={label}>`.
- **Keyboard map.**
  - `Tab` / `Shift+Tab` — move into the trigger, then into the first menu item; out of the last item closes
    the menu (behaviour layer).
  - `Enter` / `Space` on the trigger — toggle the menu.
  - `Escape` — close the menu and return focus to the trigger.
  - `Arrow Down` on the trigger — **not implemented by this component.** The panel is a `role="menu"` and
    assistive tech expects the Arrow keys to cycle its items, but the items are the product's `children` —
    the product owns that navigation. The component only guarantees that focus enters the panel on open and
    returns to the trigger on close (cross-job request CJ-0003, see docs/gaps/PLT-W1-62.md).
- **Focus order.** Trigger → first menu item → … → last menu item → (Escape/Tab) back to the trigger.
  Focus is restored to the trigger on close by the behaviour layer.
- **Live regions.** None. The menu's open/close is announced by `role="menu"`.
- **Target sizes.** The trigger and every menu row are at least 24×24 px hit areas.
- **Forced colours / reduced motion.** No animation; `prefers-reduced-motion` is a no-op.
- **RTL-safe.** Logical CSS only.

### 7.7 Internationalisation

All copy resolves through `useUi().translate` with `labels` override. No hard-coded strings.

### 7.8 Versioning

- Public: `ShellUserMenu`, `ShellUserMenuLabels`, `ShellUserMenuProps`.
- Internal: the generated id, the `onOverlayChange` subscription.
- Breaking changes: changing the `actor` shape or the `onOpen`/`onClose` semantics is breaking;
  adding an optional prop is not.

### 7.9 Test list

- The trigger has `aria-haspopup="menu"` and `aria-expanded` mirroring the behaviour layer.
- Clicking the trigger opens the panel; a second click closes it.
- `Escape` closes the panel and returns focus to the trigger.
- The panel has `role="menu"` and `aria-label` equal to `label`.
- The actor's name appears in the trigger and in the panel header.
- `onOpen`/`onClose` fire on toggle.
- The trigger's accessible name is `label` (screen-reader only; the visible name is the actor's).
## 8. ShellGlobalSearch — global search entry

Source: `src/shell/ShellGlobalSearch.tsx`. Public API: `ShellGlobalSearch`, `ShellGlobalSearchLabels`,
`ShellGlobalSearchProps`. Re-exported from `./shell/index.js` and the package `.` barrel.
The chord is registered by the parent's `ShellShortcutProvider`; this component only declares the chord it
wants bound and owns the trigger, never the ranking or the results (ch. 53, ADR-0026).

### 8.1 Public props

| Prop | Type | Default | Controlled / uncontrolled |
|---|---|---|---|
| `onOpen` | `() => void` | required | controlled callback |
| `children` | `ReactNode` | undefined | uncontrolled slot (the field on desktop) |
| `labels` | `Partial<ShellGlobalSearchLabels>` | English defaults | controlled override |
| `className` | `string` | undefined | controlled |
| `chord` | `string` | `'mod+k'` | controlled (declares the chord) |

`ShellGlobalSearchLabels`: `open`, `chordHint` — all `string`. `open` is the name of the compact trigger and
`chordHint` the key the actor has to press. The field on the desktop is the product's own control
(`children`), so the shell owns no placeholder for it.

### 8.2 Events / slots / composition

- Slot: `children` renders the field on desktop; when absent the component renders a compact button.
- Event: `onOpen` fires on click. The chord itself is fired by `ShellShortcutProvider` and calls the same
  `onOpen` path — the product wires the chord to `onOpen` through `useShellShortcut`.
- Composition: a leaf trigger, never a container.

### 8.3 Refs

None.

### 8.4 Polymorphism

`chord` is the declared chord string in `Mod+…` notation. When `children` is supplied the trigger is a slot;
otherwise it is a button with an icon and a chord hint.

### 8.5 Design tokens consumed

Colour: `--surface-background`, `--surface-foreground`, `--border-default`, `--text-link`, `--focus-ring`.
Spacing: `--space-xs/s/m`. Radius: `--radius-md`. Density: `--density-comfortable`.

### 8.6 Accessibility contract

- **Role.** The compact trigger is `<button aria-label={open}>` (icon-only, so the accessible name is the
  label). The default label is `foundation.navigation.search` ("Search or run a command"), not the generic
  "open menu": a screen-reader user who hears "open menu" on the search button cannot tell what opens. When
  `children` is supplied the field is the product's own control and this component contributes only the
  wrapper — it adds no role of its own.
- **The chord hint.** The visible hint is the chord the component declares, written for the platform the
  browser runs on (`formatChord`): `Ctrl+K` everywhere but on macOS, `⌘+K` there. The catalogue's fixed `⌘K`
  is wrong on every machine without a ⌘, so it is not the default. A caller that wants a literal passes
  `labels.chordHint`.
- **Keyboard map.**
  - `Tab` / `Shift+Tab` — move into the trigger.
  - `Enter` / `Space` on the trigger — fire `onOpen`.
  - The chord (`Mod+K` by default) is fired by `ShellShortcutProvider`; it is suppressed while the actor is
    typing or while a modal overlay has focus.
- **Focus order.** The trigger sits in the topbar's global-actions row; focus order is the topbar's concern.
- **Live regions.** None.
- **Target sizes.** The compact trigger is at least 24×24 px.
- **Forced colours / reduced motion.** No animation; `prefers-reduced-motion` is a no-op.
- **RTL-safe.** Logical CSS only.

### 8.7 Internationalisation

All copy resolves through `useUi().translate` with `labels` override. The chord hint is a label, not a raw key.

### 8.8 Versioning

- Public: `ShellGlobalSearch`, `ShellGlobalSearchLabels`, `ShellGlobalSearchProps`.
- Internal: the `onClick` callback.
- Breaking changes: changing the `chord` default or the `onOpen` contract is breaking; adding an optional
  prop is not.

### 8.9 Test list

- The compact trigger has `aria-label` equal to `open` and `title` equal to `open`.
- Clicking the trigger fires `onOpen`.
- The compact trigger renders the chord hint label.
- When `children` is supplied the wrapper renders `children` and adds no button.
- The `chord` prop is declared (the framework test verifies it fires `onOpen` through the provider).
- The chord hint shows the key of the platform the browser runs on.
## 9. ShellShortcutProvider — keyboard-shortcut framework

Source: `src/shell/ShellShortcutProvider.tsx`. Public API: `ShellShortcutProvider`, `useShellShortcut`,
`useShellShortcuts`, `ShellShortcut`, `ShellShortcutProviderProps`. Re-exported from `./shell/index.js` and
the package `.` barrel. The framework owns the chord→callback map and nothing else — it never decides what a
chord does (ch. 53, ADR-0026).

### 9.1 Public props

| Prop | Type | Default | Controlled / uncontrolled |
|---|---|---|---|
| `children` | `ReactNode` | required | uncontrolled slot |
| `shortcuts` | `readonly ShellShortcut[]` | `[]` | controlled (initial registry) |
| `onOpenHelp` | `() => void` | undefined | controlled |
| `className` | `string` | undefined | controlled |

`ShellShortcut`: `keys` (string, `Mod+…` notation), `label` (string, help-dialog name), `action` (callback).

### 9.2 Events / slots / composition

- Slot: `children` — the whole app tree sits inside the provider.
- Event: chords fire `action()`; `onOpenHelp` is exposed through the context's `openHelp`.
- Composition: the provider must wrap the entire app tree. Chords are registered at render time through
  `useShellShortcut` or passed as the `shortcuts` prop.

### 9.3 Refs

None. The listener is attached to `document` in a `useEffect`.

### 9.4 Polymorphism

`useShellShortcut(shortippet)` is the render-time registration hook; `useShellShortcuts()` reads the live
registry. Both degrade gracefully outside a provider (warn, return empty).

### 9.5 Design tokens consumed

None directly — the provider is a logic wrapper. It emits a `data-shell-region="shortcuts"` hook for styling.

### 9.6 Accessibility contract

- **Role.** The provider is a `<div>` with no semantic role (it is a behaviour container, not a landmark).
- **Keyboard map.**
  - `Mod+<key>` — fire the registered shortcut's `action`. `Mod` is `meta` on macOS, `ctrl` elsewhere.
  - `Tab` / `Shift+Tab` / arrow keys — **not intercepted**; they move focus normally.
  - Chords are **suppressed** while the actor is typing into an `<input>`, `<textarea>`, `<select>` or
    `contentEditable` element, and while a modal overlay is open. Two markers count as an open modal: the
    shell's own drawer (`[data-modal="true"]`) and the design system's modal dialog (`[aria-modal="true"]`
    outside a hidden subtree — a closed dialog is in the document but it is not open). The check reads the
    document and not the focused element: a modal that took the focus away still owns the keys.
  - A chord fires only when the modifiers it names are the modifiers that are held. `Mod+K` does not fire
    while Shift or Alt is held — the actor pressed a different chord. A character that carries its own shift
    state (`?`, `!`) is the exception, because the character *is* the shifted key.
- **Focus order.** The provider does not move focus; it is transparent to the tab order.
- **Live regions.** None. Shortcut firing is an action, not an announcement.
- **Target sizes.** Not applicable (no controls of its own).
- **Forced colours / reduced motion.** No animation; `prefers-reduced-motion` is a no-op.
- **RTL-safe.** No geometry; nothing to make RTL-safe.

### 9.7 Internationalisation

`ShellShortcut.label` is a human-readable string for the help dialog and comes from the product (already
translated). The framework renders no text of its own.

### 9.8 Versioning

- Public: `ShellShortcutProvider`, `useShellShortcut`, `useShellShortcuts`, `ShellShortcut`, `ShellShortcutProviderProps`,
  `ShellShortcutRegistration`.
- Internal: `ShortcutContext`.
- Breaking changes: changing the `Mod+…` notation or the suppression rules is breaking (changeset required);
  adding a hook or optional prop is not.

### 9.9 Test list

- A registered shortcut fires its `action` when the chord is pressed.
- `Mod` resolves to `metaKey` on macOS and `ctrlKey` elsewhere (both paths tested).
- Chords are suppressed while typing into an `<input>`.
- Chords are suppressed while a modal overlay is open — the shell's drawer and the design system's dialog, with
  the focus inside the modal and with the focus outside it.
- `useShellShortcut` registers a chord at render time and unregisters on unmount.
- `useShellShortcut` outside a provider warns once and does not throw.
- `useShellShortcuts` returns the live registry (reflects register/unregister).
- `shortcuts` passed to the provider appear in the registry.
- Duplicate `keys` are ignored (first registration wins).
## 10. ShellSessionExpired — session-expired modal

Source: `src/shell/ShellSessionExpired.tsx`. Public API: `ShellSessionExpired`, `useSessionExpired`,
`ShellSessionExpiredLabels`, `ShellSessionExpiredProps`. Re-exported from `./shell/index.js` and the
package `.` barrel. Fires when the gateway emits `auth.session_expired` or returns 401 on a write. The modal
owns the decision to block the UI; the auth domain owns the token. Nothing here touches credentials (ch. 34).

### 10.1 Public props

| Prop | Type | Default | Controlled / uncontrolled |
|---|---|---|---|
| `busy` | `boolean` | `false` | controlled (auth exchange in flight) |
| `onReauth` | `() => void` | required | controlled callback |
| `labels` | `Partial<ShellSessionExpiredLabels>` | English defaults | controlled override |
| `className` | `string` | undefined | controlled |

`ShellSessionExpiredLabels`: `title`, `body`, `reauth`, `working` — all `string`.

### 10.2 Events / slots / composition

- Slot: none (the body is a `<p>` from `body`).
- Event: `onReauth` fires on the button click. The product performs the actual token exchange.
- Composition: the modal is always `open` when mounted — mounting it is the signal that the session is gone.
  The only way out is the re-auth path.

### 10.3 Refs

None. `Dialog` owns its own focus trap.

### 10.4 Polymorphism

`busy` swaps the button label between `reauth` and `working` and disables the button. The modal is a single
concrete type.

### 10.5 Design tokens consumed

Colour: `--surface-background`, `--surface-foreground`, `--border-default`, `--status-danger` (dialog),
`--focus-ring`. Spacing: `--space-block`. Elevation: `--elevation-3`. Radius: `--radius-md`. Density: `--density-comfortable`.

### 10.6 Accessibility contract

- **Role.** `<Dialog>` — a modal dialog with `title` and `description`. It carries `data-ottili-behaviour="focus-trap"`
  so the behaviour module traps focus and handles Escape.
- **Keyboard map.**
  - `Tab` / `Shift+Tab` — cycle the modal's controls (the re-auth button is the only one).
  - `Enter` / `Space` on the button — fire `onReauth`.
  - `Escape` — **closes the modal in practice.** `ShellSessionExpired` renders `Dialog` with the default
    `open` (no `onClose`), and `Dialog`'s focus-trap handler in `@ottili/foundation-ui/behaviour` calls
    `closeOverlay(trap.id)` on Escape and on scrim click. The component as shipped does **not** enforce the
    blocking contract its own comment claims ("the only way out is the re-auth path"). That enforcement is a
    gap recorded in `docs/gaps/PLT-W1-62.md` (CJ-0014): the design system's `Dialog` has no "not dismissible"
    mode, so the repair is in a path this job does not own.
- **Focus order.** Focus enters the dialog on mount and stays there while open: the component moves the focus
  to the dialog's first control when it mounts, and restores it to the element that was active before the
  expiry when it unmounts. A modal that leaves the focus behind it lets the actor type into a page they can
  no longer see.
- **Live regions.** The dialog's `title`/`description` are announced on mount by the dialog semantics.
- **Target sizes.** The re-auth button is at least 24×24 px.
- **Forced colours / reduced motion.** No animation; `prefers-reduced-motion` is a no-op.
- **RTL-safe.** Logical CSS only.

### 10.7 Internationalisation

All copy resolves through `useUi().translate` with `labels` override. No hard-coded strings.

### 10.8 Versioning

- Public: `ShellSessionExpired`, `useSessionExpired`, `ShellSessionExpiredLabels`, `ShellSessionExpiredProps`.
- Internal: the `Dialog` configuration.
- Breaking changes: making the modal dismissible (changing the Escape contract) is breaking; adding an
  optional prop is not.

### 10.9 Test list

- The modal is `open` when mounted and renders `title` and `body`.
- The re-auth button fires `onReauth` on `Enter` and on `Space`.
- When `busy` is true the button reads `working` and is disabled.
- `Escape` and a scrim click close the modal (observed behaviour — see §10.6; the blocking enforcement is gap CJ-0004).
- The focus enters the dialog when the modal opens and returns to the previous element when it closes.
- `useSessionExpired` sets `expired` via `markExpired` and clears via `clear`.
- The dialog has the dialog role and an accessible name equal to `title`.

## 11. ShellStatusBanner — offline / degraded / maintenance banners

Source: `src/shell/ShellStatusBanner.tsx`. Public API: `ShellStatusBanner`, `ShellStatusBannerLabels`,
`ShellConnectivity`, `ShellStatusBannerProps`. Re-exported from `./shell/index.js` and the package `.` barrel.
A thin wrapper around foundation-ui's `Banner` that owns the shell's three degradation states and nothing else.

### 11.1 Public props

| Prop | Type | Default | Controlled / uncontrolled |
|---|---|---|---|
| `state` | `ShellConnectivity` | required | controlled |
| `body` | `string` | `translate(...)` | controlled override |
| `onDismiss` | `() => void` | undefined | controlled |
| `labels` | `Partial<ShellStatusBannerLabels>` | English defaults | controlled override |
| `className` | `string` | undefined | controlled |

`ShellConnectivity`: `'online' | 'degraded' | 'maintenance' | 'offline'`.
`ShellStatusBannerLabels`: `offline`, `degraded`, `maintenance` — all `string`. The dismiss control belongs to
the design system's `Banner`, which renders, names and labels it itself (`foundation.action.dismiss`).

### 11.2 Events / slots / composition

- Slot: none (title and body are data, rendered by `Banner`).
- Event: `onDismiss` fires on the dismiss control click.
- Composition: `state: 'online'` renders **nothing** — a banner that shows itself when there is nothing to show
  is the failure mode this component exists to prevent.

### 11.3 Refs

None.

### 11.4 Polymorphism

The `state` enum maps to a `Banner` intent and a body key. `body` overrides the catalogue text for a specific
dependency (e.g. "Valkey unavailable").

### 11.5 Design tokens consumed

Colour: `--surface-background`, `--surface-foreground`, `--status-danger` (offline), `--status-warning` (degraded),
`--status-informative` (maintenance), `--status-neutral`, `--focus-ring`. Spacing: `--space-block`.
Radius: `--radius-sm`. Density: `--density-comfortable`.

### 11.6 Accessibility contract

- **Role.** The underlying `Banner` carries `role="status"` (a polite live region), so the banner is announced
  without moving focus.
- **Keyboard map.**
  - `Tab` / `Shift+Tab` — move into the dismiss control (the only focusable when present).
  - `Enter` / `Space` on the dismiss control — fire `onDismiss`.
- **Focus order.** The banner sits above the page content; focus does not move on banner appearance (it is a
  live region, not a dialog).
- **Live regions.** `role="status"` announces the connectivity change.
- **Target sizes.** The dismiss control is at least 24×24 px.
- **Forced colours / reduced motion.** No animation; `prefers-reduced-motion` is a no-op.
- **RTL-safe.** Logical CSS only.

### 11.7 Internationalisation

All copy resolves through `useUi().translate` with `labels` override. No hard-coded strings.

### 11.8 Versioning

- Public: `ShellStatusBanner`, `ShellStatusBannerLabels`, `ShellConnectivity`, `ShellStatusBannerProps`.
- Internal: the `INTENT`/`BODY_KEY` maps.
- Breaking changes: adding a connectivity state is not breaking (additive enum); changing an existing state's
  intent or body key is breaking.

### 11.9 Test list

- `state: 'online'` renders nothing (returns `null`).
- Each non-online state renders its title and the catalogue body text.
- The dismiss control fires `onDismiss` on `Enter` and `Space`.
- The dismiss control is absent when `onDismiss` is not supplied.
- The banner region has `role="status"`.
- A custom `body` overrides the catalogue text.
- The intent maps correctly: offline → danger, degraded → warning, maintenance → informative.

## 12. ShellPageTemplate — page templates

Source: `src/shell/ShellPageTemplate.tsx`. Public API: `ShellPageTemplate`, `ShellPageTemplateProps`,
`ShellPageVariant`. Re-exported from `./shell/index.js` and the package `.` barrel.
Each template owns the page's landmark structure (one h1 + descriptive title, a heading level, a region set) and
nothing else — the content is a slot.

### 12.1 Public props

| Prop | Type | Default | Controlled / uncontrolled |
|---|---|---|---|
| `variant` | `ShellPageVariant` | required | controlled |
| `title` | `ReactNode` | required | controlled (the single h1) |
| `description` | `ReactNode` | undefined | controlled |
| `children` | `ReactNode` | required | uncontrolled slot |
| `actions` | `ReactNode` | undefined | uncontrolled slot (toolbar) |
| `aside` | `ReactNode` | undefined | uncontrolled slot (detail/settings rail) |
| `className` | `string` | undefined | controlled |

`ShellPageVariant`: `'list' | 'detail' | 'form' | 'dashboard' | 'settings' | 'blank'`.

### 12.2 Events / slots / composition

- Slots: `children` (main content), `actions` (toolbar under the heading), `aside` (right rail).
- Events: none — the template is a pure layout shell.
- Composition: the template enforces one h1 per screen. A page with two h1s is a page that has broken its
  heading hierarchy, and the template is the place to enforce that.

### 12.3 Refs

None.

### 12.4 Polymorphism

`variant` selects the landmark class and the region. `blank` renders the content with no chrome — useful
for canvas-first layouts and auth pages.

### 12.5 Design tokens consumed

Colour: `--surface-background`, `--surface-foreground`, `--border-default`, `--text-*`, `--focus-ring`.
Spacing: `--space-block`, `--layout-content-max`. Typography: `--text-*`. Radius: `--radius-md`.
Density: `--density-comfortable`.

### 12.6 Accessibility contract

- **Role.** `<section data-shell-region={region} aria-label={landmarkLabel}>` — the named region of the
  page — with a plain `<div>` for the content and an `<aside aria-label={inspector}>` when `aside` is
  supplied. The heading is a single `<h1>`. The content row carries no name of its own: an `aria-label`
  on an element without a role is prohibited (axe: `aria-prohibited-attr`) and is ignored by the
  assistive technology, and the page is already inside the `main` landmark of the frame.
- **Keyboard map.** The template is transparent to the keyboard — it is the content's controls that respond.
- **Focus order.** The template does not move focus; the first focusable in `children` receives it on `Tab`.
- **Live regions.** None.
- **Target sizes.** Not applicable (no controls of its own); interactive children must meet 24×24 px.
- **Forced colours / reduced motion.** No animation; `prefers-reduced-motion` is a no-op.
- **RTL-safe.** Logical CSS only.

### 12.7 Internationalisation

The aside label resolves through `useUi().translate`. The `landmarkLabel` is the title of the page — the
product's own, already-translated text — and falls back to `foundation.navigation.main` when the title is
not a plain string. `title`/`description`/`children` are already-translated ReactNode from the product. No
hard-coded strings, and no catalogue key ever reaches the DOM: a key the catalogue does not know is
answered with the key itself.

### 12.8 Versioning

- Public: `ShellPageTemplate`, `ShellPageTemplateProps`, `ShellPageVariant`.
- Internal: the `REGION` map.
- Breaking changes: changing the `variant` set's existing semantics is breaking; adding a variant is not.

### 12.9 Test list

- Renders exactly one `<h1>` containing `title`.
- `description` renders under the heading when supplied.
- `actions` renders in the actions row when supplied.
- `children` renders in the main region; `aside` renders in the aside region.
- The page's region has `aria-label` equal to the title of the page, or to the catalogue's name for the
  main content when the title is not a plain string.
- The content row carries no name: no element of the template names itself with a catalogue key.
- The aside region has `aria-label` equal to the translated inspector label.
- Each variant emits its `data-shell-region` value.
- `variant: 'blank'` renders the content with no header chrome.

## 13. Versioning and changeset rule

### 13.1 Public API surface

Exported from the package `.` barrel (`packages/foundation-shell/src/index.ts`) and the `./shell` subpath
barrel (`packages/foundation-shell/src/shell/index.ts`). The authoritative type companion is
`packages/foundation-shell/src/shell/types.ts`.

| Component | Public exports |
|---|---|
| ShellErrorBoundary | `ShellErrorBoundary`, `useFrameError`, `ShellErrorBoundaryLabels`, `ShellErrorBoundaryProps` |
| ShellModuleFrame | `ShellModuleFrame`, `lazyModule`, `lazy`, `ModuleFrameLabels`, `ShellModuleFrameProps` |
| ShellBreadcrumbs | `ShellBreadcrumbs`, `ShellBreadcrumbsProps`, `BreadcrumbItem` |
| NotificationBell | `NotificationBell`, `NotificationBellLabels`, `NotificationBellProps`, `ShellInboxSnapshot` |
| ShellUserMenu | `ShellUserMenu`, `ShellUserMenuLabels`, `ShellUserMenuProps` |
| ShellGlobalSearch | `ShellGlobalSearch`, `ShellGlobalSearchLabels`, `ShellGlobalSearchProps` |
| ShellShortcutProvider | `ShellShortcutProvider`, `useShellShortcut`, `useShellShortcuts`, `ShellShortcut`, `ShellShortcutProviderProps`, `ShellShortcutRegistration` |
| ShellSessionExpired | `ShellSessionExpired`, `useSessionExpired`, `ShellSessionExpiredLabels`, `ShellSessionExpiredProps` |
| ShellStatusBanner | `ShellStatusBanner`, `ShellStatusBannerLabels`, `ShellConnectivity`, `ShellStatusBannerProps` |
| ShellPageTemplate | `ShellPageTemplate`, `ShellPageTemplateProps`, `ShellPageVariant` |

The `./shell` subpath barrel also exports the pure helpers of the package, because a product that builds its
own topbar needs the same grammar the shell uses: `chordMatches`, `describeChord`, `formatChord`,
`isEditableTarget`, `isMacUserAgent`, `parseChord`, `mergeShortcuts`, `releaseRegistration`,
`intersectCapabilities`, `pickCompany`, `resolveCompanySelection`, `formatCount`, `formatRelativeTime`,
`formatUnreadCount`, `truncateLabel` and `resolveInboxState`, plus the hook that owns the open state of a
disclosure (`useOverlayOpen`). The types of the chord grammar — `ChordEvent` and `ParsedChord` — are public
as well: a consumer that calls the public `chordMatches` has to be able to name the event it passes to it.
The types of the company rules are public for the same reason: `CompanyCandidate`, `CompanyOption`,
`CompanySelection`, `CompanyPick`, `CompanyPickOutcome` and `CapabilityMap` are the shapes the public
`resolveCompanySelection` and `pickCompany` speak in, and a consumer that cannot name them cannot type the
selection it holds.
`isMacUserAgent` was added in PLT-W1-62 (TASK-0004): the chord hint
has to name the key of the machine the actor is on.

### 13.2 Internal surface

Not exported, subject to change without notice: generated ids, the `onOverlayChange` subscriptions, the
`INTENT`/`BODY_KEY`/`REGION` maps, `ShortcutContext`, `ErrorBoundaryState`,
`handleRetry`, the spinner default, the `content` memo, the label resolver (`src/shell/labels.ts`), the
generated-id helper (`src/shell/elementId.ts`), the modal check of the shortcut provider and the empty
shortcut registry (`EMPTY_SHORTCUT_REGISTRY`).

### 13.3 Changeset rule

- **Breaking.** Any change to a public prop's type, default or semantics; the `Mod+…` notation; the suppression
  rules; the `module: null → nothing` contract; the `BreadcrumbItem` shape; the `actor` shape; the `chord`
  default; the Escape/srim behaviour of `ShellSessionExpired`; the connectivity-state→intent mapping.
- **Non-breaking.** Adding an optional prop, a hook, a variant, or an enum member; fixing a bug that does not
  change the documented contract; internal refactors.
- Every breaking change ships a changeset entry naming the affected component, the old and new contract, and
  the migration path for consumers.

## 14. Performance budget

The shell is on every route of every product of the platform, so its weight and its cost are
part of the contract. The numbers below are measured, published and enforced; the enforcement
lives in `packages/foundation-shell/tests/shell/` (the bundle and the packaging) and in
`packages/foundation-shell/src/shell/tests/e2e/shell-performance.spec.mjs` (the render and the
memory, in a real Chromium).

### 14.1 The bundle of the `./shell` subpath

| What | Budget | Measured |
|---|---|---|
| Raw (minified, tree-shaken, React and the design system external) | 22,240 B | 19,339 B |
| Gzip | 7,617 B | 6,623 B |

The budget is the measurement plus 15 %. The margin covers a legitimate change; it does not
cover a regression and it is not a target to grow into. The measurement is the esbuild
metafile, so a bundle that grows beyond the budget is traced to the file that caused it. The
design system is external because the host provides it and because the shell does not own it;
its own cost is not part of this budget (and cannot be measured here at all — the barrel of
`@ottili/foundation-ui` is not valid ESM, cross-job request CJ-0001).

A consumer that imports a single primitive does not pay for the whole family: the barrel
tree-shakes, and the run proves it.

### 14.2 The render of the largest supported data size

The largest data size the shell supports is 10,000 rows — the navigation of the frame and the
inbox of the bell. A cold render of that size must not take more than 5,000 ms, and ten times
the rows must not cost a hundred times the time (the run compares 1,000 rows with 10,000
rows, so a quadratic render fails even on a fast host).

### 14.3 The memory of a mount/unmount cycle

Two hundred mount/unmount cycles of the frame must leave:

- no listener **more** than the frame had before the cycles — on the document, the window and the
  container alike. The frame's own root keeps the listeners the framework binds to it (the last run
  measured 1 on the document, 13 on the window and 142 on the container); what must not happen is that
  every cycle leaves another one behind;
- no observer connected (the observer of a disclosure is disconnected with its mount): the last run
  created 200 and disconnected 200;
- no more than 8 MB of heap growth (the last run grew the heap by 0.61 MB).

The measurement asks the collector to run before and after the cycles, because the heap of a
React tree grows by tens of megabytes for reasons that have nothing to do with a leak when the
collector is left to itself.

The numbers of the last run are the committed record
(`packages/foundation-shell/tests/shell/performance-measurement.json`); the readme publishes them and
the unit test ties the two together, so a readme cannot quote a number that no run produced.
