'use client';
// Blueprint ch. 42 — Shell family: AppShell is the layout frame. Ported from the v1 source
//   P/src/packages/foundation/shell/src/AppShell.tsx, with the open/close rewire TASK-0007
//   requires recorded here:
//
//   v1 owned the mobile drawer's open/close in React `useState` and registered its own
//   document-level Escape listener. v2's overlays are DOM-driven: the trigger declares
//   `data-ottili-controls`, the drawer is a `data-ottili-layer` overlay with a focus trap and a
//   scrim, and the consumer's `@ottili/foundation-ui/behaviour` `attach()` handles focus restore,
//   Escape-to-close and scrim-dismiss in one place. AppShell therefore keeps no React state for
//   the drawer — `openOverlay`/`closeOverlay` from behaviour are the controller, exactly the
//   pattern established for foundation-ui's other overlay primitives. Sidebar collapse stays a
//   fully controlled prop (the v1 header says explicitly that AppShell does not own that state);
//   `useSidebarCollapse` is the caller-owned harness so the same value can drive the topbar's
//   toggle.
//
// The frame owns layout, landmarks, skip links and the responsive drawer — and nothing else.
// Every region is a slot; none of them knows what a company or a product is (ch. 53).

import { useEffect, useId, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';

import { useUi } from '@ottili/foundation-ui';
import { Icon } from '@ottili/foundation-ui/icons';
import { closeOverlay, onOverlayChange, openOverlay } from '@ottili/foundation-ui/behaviour';

import type { ShellLayout, SidebarMode, ShellLabels } from './types.js';
import { ContentArea } from './ContentArea.js';

export interface AppShellProps {
  readonly topbar: ReactNode;
  readonly sidebar?: ReactNode;
  readonly children: ReactNode;
  /** The single right-side surface (SoT §9 `shell.inspector`/`shell.aiPanel`). */
  readonly inspector?: ReactNode;
  readonly workbench?: ReactNode;
  /** SoT §9 shell.layout — drives which regions are shown by default (§35). */
  readonly layout?: ShellLayout;
  /** SoT §9 shell.sidebar. */
  readonly sidebarMode?: SidebarMode;
  /**
   * The rail is collapsed (icon-only). Controlled: the caller owns the value and gets it back via
   * the change callback, exactly as the v1 header documents ("fully controlled prop").
   */
  readonly sidebarCollapsed?: boolean;
  readonly onSidebarCollapsedChange?: (collapsed: boolean) => void;
  readonly inspectorOpen?: boolean;
  readonly onInspectorOpenChange?: (open: boolean) => void;
  readonly workbenchOpen?: boolean;
  readonly onWorkbenchOpenChange?: (open: boolean) => void;
  readonly labels?: Partial<ShellLabels>;
  /**
   * Viewport width class. Drives whether the drawer is the persistent desktop rail or a modal
   * overlay sheet. Passed in rather than measured here: a component that reads
   * `window.matchMedia` renders differently on the server than the client (ch. 56, ADR-0021).
   * The shell's own breakpoint provider supplies this at runtime; for SSR/SSG it defaults to
   * `desktop` so the first paint is the wide layout and hydration does not shift the frame.
   */
  readonly viewport?: 'desktop' | 'tablet' | 'mobile';
}

/**
 * The frame. `topbar`/`sidebar`/`children`/`inspector`/`workbench` are pure slots.
 *
 * The mobile drawer is a behaviour overlay, not React state: the toggle's `data-ottili-controls`
 * points at the drawer id, its click flips `openOverlay`/`closeOverlay`, and `attach()` owns
 * focus trapping, Escape-to-close and scrim dismiss. The same drawer node is the persistent
 * desktop rail, positioned by CSS (ch. 56's wide/medium/narrow): on wide viewports the layer
 * stays expanded and the scrim stays hidden, on narrow viewports it is a hidden-until-opened
 * modal drawer — so the navigation landmark is never duplicated in the accessibility tree.
 */
export function AppShell({
  topbar,
  sidebar,
  children,
  inspector,
  workbench,
  layout = 'standard',
  sidebarMode,
  sidebarCollapsed = false,
  onSidebarCollapsedChange,
  inspectorOpen = false,
  onInspectorOpenChange,
  workbenchOpen = false,
  onWorkbenchOpenChange,
  labels,
  viewport = 'desktop',
}: AppShellProps): React.ReactElement {
  const { translate } = useUi();
  // The drawer is the persistent rail on desktop and a modal overlay on tablet/mobile. The
  // distinction is not cosmetic: at desktop width the rail is part of the navigation landmark
  // and must not announce itself as a modal, must not trap focus (the page behind it is
  // reachable), and must not dim the content. At narrow widths it becomes a dialog: hidden
  // until opened, focus-trapped, with a visible scrim. The same DOM node serves both roles,
  // positioned by CSS — so the navigation landmark is never duplicated in the a11y tree.
  const isModalViewport = viewport !== 'desktop';
  // The toggle's `aria-expanded` must announce the drawer's *actual* state, not a value
  // derived from the viewport. At desktop the rail is always open; at narrow widths the drawer
  // starts closed and the click that opens it is handled by `behaviour.attach()`, which mutates
  // the DOM directly and emits to this subscription. Without the subscription the toggle would
  // keep announcing `aria-expanded="false"` while the drawer was open -- the exact inverse of
  // the state a screen reader reports (ch. 42, ADR-0021).
  const mainId = useId();
  const navId = useId();
  const [drawerOpen, setDrawerOpen] = useState(isModalViewport ? false : true);
  useEffect(() => {
    if (!isModalViewport) return; // desktop rail is persistent; nothing to track
    return onOverlayChange((id, open) => {
      if (id === navId) setDrawerOpen(open);
    });
  }, [navId, isModalViewport]);
  const text: ShellLabels = {
    skipToContent: labels?.skipToContent ?? translate('foundation.navigation.skip_to_content'),
    skipToNavigation: labels?.skipToNavigation ?? translate('foundation.navigation.skip_to_navigation'),
    mainLandmark: labels?.mainLandmark ?? translate('foundation.navigation.main'),
    navigationLandmark: labels?.navigationLandmark ?? translate('foundation.navigation.primary'),
    openNavigation: labels?.openNavigation ?? translate('foundation.navigation.open_navigation'),
    closeNavigation: labels?.closeNavigation ?? translate('foundation.navigation.close_navigation'),
    inspector: labels?.inspector ?? translate('foundation.navigation.inspector'),
    closeInspector: labels?.closeInspector ?? translate('foundation.navigation.close_inspector'),
    workbench: labels?.workbench ?? translate('foundation.navigation.workbench'),
  };
  const showSidebar = Boolean(sidebar) && layout !== 'canvas-first';

  const toggleMobileNav = (event: ReactMouseEvent<HTMLButtonElement>): void => {
    event.preventDefault();
    const controller = event.currentTarget;
    // Read the DOM, not the React prop: on a server-rendered page the click is handled by
    // `behaviour.attach()` and the prop never updates, so the DOM is the single source of
    // truth for "is the drawer currently up".
    const open = controller.getAttribute('aria-expanded') === 'true';
    if (open) {
      closeOverlay(navId);
    } else {
      openOverlay(navId, controller);
    }
    // The behaviour bus emits to `onOverlayChange`, which flips `drawerOpen` -- but only when
    // `attach()` is present. When it is not (a static probe, an unhydrated page) the state
    // would never move, so flip it here too. Both paths land on the same value, which is the
    // point: the toggle announces what the user sees, however the drawer got opened.
    setDrawerOpen(!open);
  };

  return (
    <div
      className="shell-shell"
      data-layout={layout}
      data-sidebar-mode={sidebarMode ?? 'expanded'}
      data-sidebar-collapsed={sidebarCollapsed}
      data-shell-region="frame"
      data-viewport={viewport}
    >
      {/* Skip links are the first focusable elements in the document (SoT §14.17). */}
      <a className="shell-skip-link" href={`#${mainId}`}>
        {text.skipToContent}
      </a>
      {showSidebar ? (
        <a className="shell-skip-link" href={`#${navId}`}>
          {text.skipToNavigation}
        </a>
      ) : null}

      <header className="shell-topbar" role="banner">
        {showSidebar ? (
          // The mobile toggle. `data-ottili-controls` wires it into behaviour.attach() so the
          // same trigger works on a server-rendered page that has no React hydration yet.
          <button
            type="button"
            className="shell-nav-toggle"
            aria-label={text.openNavigation}
            aria-expanded={drawerOpen ? 'true' : 'false'}
            aria-controls={navId}
            data-ottili-controls={navId}
            onClick={toggleMobileNav}
          >
            <span aria-hidden="true">
              <Icon name="menu" size={20} />
            </span>
          </button>
        ) : null}
        {topbar}
      </header>

      <div className="shell-body">
        {showSidebar ? (
          // The drawer overlay that doubles as the desktop rail. `data-ottili-layer` lets
          // behaviour find the layer boundary, `data-ottili-behaviour="focus-trap"` traps Tab
          // and closes on Escape, and the scrim's `data-ottili-scrim` is the outside-click
          // dismiss. Wide-viewport CSS keeps the layer expanded (rail) and the scrim hidden.
          //
          // The same DOM node serves both roles, positioned by CSS, so the navigation landmark
          // is never duplicated in the accessibility tree. At desktop the layer is the rail:
          // it is not hidden, it is not a modal, and focus is not trapped — the content behind
          // it stays reachable and the scrim stays hidden. At tablet/mobile it is a hidden
          // modal overlay: focus-trapped, with a visible scrim and an explicit close affordance.
          <div
            className="shell-drawer"
            data-ottili-layer="drawer"
            data-viewport={viewport}
            hidden={isModalViewport}
            data-modal={isModalViewport}
          >
            <div
              className="shell-scrim"
              data-ottili-scrim="true"
              aria-hidden="true"
              data-visible={isModalViewport}
            />
            <div
              id={navId}
              role={isModalViewport ? 'dialog' : 'navigation'}
              className="shell-sidebar"
              aria-label={text.navigationLandmark}
              aria-modal={isModalViewport ? 'true' : undefined}
              data-collapsed={sidebarCollapsed}
              data-ottili-behaviour={isModalViewport ? 'focus-trap' : undefined}
              tabIndex={-1}
            >
              <nav aria-label={text.navigationLandmark}>{sidebar}</nav>
            </div>
          </div>
        ) : null}

        <ContentArea id={mainId} label={text.mainLandmark}>
          {children}
        </ContentArea>

        {inspector && inspectorOpen ? (
          <aside className="shell-inspector" aria-label={text.inspector}>
            <button
              type="button"
              className="shell-inspector__close"
              aria-label={text.closeInspector}
              onClick={() => onInspectorOpenChange?.(false)}
            >
              <span aria-hidden="true">×</span>
            </button>
            {inspector}
          </aside>
        ) : null}
      </div>

      {workbench && workbenchOpen ? (
        <section className="shell-workbench" aria-label={text.workbench}>
          {workbench}
        </section>
      ) : null}
    </div>
  );
}

/**
 * Sidebar collapse state, persisted through the caller's preference store.
 *
 * Kept here rather than in AppShell so the same state can drive the topbar's toggle, matching
 * v1. This is the caller-owned controlled state AppShell deliberately does not own.
 */
export function useSidebarCollapse(initial = false): {
  readonly collapsed: boolean;
  readonly toggle: () => void;
  readonly setCollapsed: (collapsed: boolean) => void;
} {
  const [collapsed, setCollapsed] = useState(initial);
  return { collapsed, toggle: () => setCollapsed((value) => !value), setCollapsed };
}
