# @ottili/foundation-shell/shell

The shell primitives of the Ottili platform: the frame of an application, the parts around it
and the pure logic behind them. Everything here is a *slot* — no product content, no HQ/LD3/
Rooke data, no browser API at import time (SSR-safe).

```ts
import { NotificationBell, ShellBreadcrumbs, ShellPageTemplate } from '@ottili/foundation-shell/shell';
```

## When to use which component

| Component | Use it when | Not for |
| --- | --- | --- |
| `ShellPageTemplate` | A page needs the frame: one `h1`, the description, the actions, the variants (`list`, `detail`, `dashboard`, `settings`, `form`, `blank`). | Pages that bring their own heading. |
| `ShellModuleFrame` | A route loads a module lazily and the frame has to own the loading and the failure of it. | Content that is already there. |
| `ShellErrorBoundary` | A part of the frame may throw and the actor needs a way out (retry). | A failure that must take the whole application down. |
| `ShellBreadcrumbs` | The trail of the frame is owned by the shell and the product supplies the crumbs. | A trail the product draws itself. |
| `NotificationBell` | The product has a notification centre and the shell owns the affordance, the badge and the panel. | The content of the inbox — that is the notifications service. |
| `ShellUserMenu` | The account menu of the frame: the actor, the items, the focus. | The account pages. |
| `ShellGlobalSearch` | The command palette is opened with a chord and the trigger lives in the topbar. | The ranking of the results. |
| `ShellShortcutProvider` | The frame registers chords and the help dialog lists them. | Chords of a single page — use `useShellShortcut`. |
| `ShellSessionExpired` | The session is gone: the actor has to re-authenticate, and the modal blocks the frame. | A failed request — that is a page state. |
| `ShellStatusBanner` | The platform host is unreachable or the connection changed. | A message of the product. |

The pure logic is exported next to the components: `parseChord`/`formatChord` (the chord
grammar), `mergeShortcuts`/`releaseRegistration` (the registry), `useOverlayOpen` (the open
state of a disclosure), `pickCompany`/`resolveCompanySelection` (the company rules),
`formatUnreadCount`/`formatRelativeTime`/`truncateLabel` (the formatting) and
`resolveInboxState` (the state of the inbox). A product that builds its own topbar binds the
same rules instead of re-implementing them.

## The API in brief

The components that own copy take `labels?: Partial<…Labels>` and fall back to the shared
catalogue, so no literal UI string is written in a product. `ShellErrorBoundary` takes the
whole set (`ShellErrorBoundaryLabels`). `ShellBreadcrumbs`, `ShellShortcutProvider` and
`ShellPageTemplate` own no copy at all: their text is the page's own title and the catalogue.
Every component renders named exports only.

One resolver owns the order for every label: the `labels` prop wins, the catalogue comes next,
and the English default is the last resort. A catalogue that answers with the key itself has no
entry, so the default is used instead of the key — a raw key in an `aria-label` is read out by a
screen reader.

```tsx
import { useUi } from '@ottili/foundation-ui';
import { ShellPageTemplate } from '@ottili/foundation-shell/shell';

export function OrdersPage({ create }: { create: () => void }) {
  const { translate } = useUi();
  return (
    <ShellPageTemplate
      variant="list"
      title={translate('nav.hq.orders')}
      actions={
        <button type="button" onClick={create}>
          {translate('foundation.action.create_first')}
        </button>
      }
    >
      <OrdersTable />
    </ShellPageTemplate>
  );
}
```

`nav.hq.orders` is a key of the product's own catalogue, `foundation.action.create_first` one
of the platform's. The description of the page is optional and takes the same kind of key.

## Accessibility notes

- The frame has exactly one `h1`; its landmarks are named (`banner`, `navigation`, `main`),
  and the page's own region carries the name of the page — the title of the page.
- The disclosures (`NotificationBell`, `ShellUserMenu`) are `aria-expanded` and own the focus:
  the focus enters the panel, roams inside it and returns to the trigger when it closes.
- The bell announces its state in a polite live region and distinguishes *loading* from
  *empty* — an inbox that is still arriving must never read as an inbox that is empty.
- The session modal takes the focus on mount and gives it back on unmount; the re-auth
  button is disabled while the token is exchanged.
- No name of the shell is a catalogue key: the run reads every `aria-label`, `aria-labelledby`
  and `title` of every state and fails on a key.
- The axe run of this package covers eighteen states (loading, empty, error, disabled,
  invalid, selected, busy, forced colours, reduced motion) and allows no serious or critical
  finding in any of them.

## The performance budget

| What | Budget | Measured |
| --- | --- | --- |
| Bundle of the `./shell` subpath (React and the design system external) | 22,240 B raw / 7,617 B gzip | 19,339 B / 6,623 B |
| Cold render of 10,000 rows (the navigation of the frame, 40,061 DOM nodes) | 5,000 ms | 410.5 ms (Chromium, this host) |
| Cold render of 10,000 rows (the inbox of the bell) | 5,000 ms | 234.2 ms (Chromium, this host) |
| 1,000 entries against 10,000 entries | 20× the smaller render plus 500 ms | 2.4× (166.5 ms against 395.3 ms) |
| Heap growth over 200 mount/unmount cycles | 8 MB | 0.61 MB (the collector asked to run) |
| Listeners after 200 mount/unmount cycles | no growth over the baseline | 1 document, 13 window, 142 container (the framework's own) |
| Observers after 200 mount/unmount cycles | no growth over the baseline | 200 created, 200 disconnected, 0 live |

The bundle budget is the measurement plus 15 % and is enforced by
`tests/shell/bundle-budget.test.mjs` (esbuild metafile). The render and the memory budgets
are enforced by `src/shell/tests/e2e/shell-performance.spec.mjs` in a real Chromium. The
measured column is the record of the last run (`tests/shell/performance-measurement.json`),
which the unit test ties to this table. The numbers are the ones of a shared host: they are
a ceiling, not a promise, and a run on a loaded machine measures more.
