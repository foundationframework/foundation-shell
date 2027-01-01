'use client';
// Blueprint ch. 42 — Shell family: Breadcrumb (SoT §47.2, the shell's page-context trail).
//   Ported from the v1 source P/src/packages/foundation/ui/src/navigation/nav.tsx
//   (`Breadcrumbs`), which the "check navigation/nav.tsx" instruction in TASK-0007 points at —
//   v1 kept the standalone crumb trail in its navigation module rather than in `shell/`, and this
//   port moves it into the shell package because the trail is a frame-level concern (the topbar
//   renders it). The v1 `collapsed` reveal button (where a deep hierarchy would wrap) is ported
//   with the accessibility tree preserved: the middle crumbs stay reachable by the reader via the
//   "Show all breadcrumb levels" control, and the revealed list is what appears after the click.
//
// The expand/collapse here is a *content-reveal*, not an overlay or a focus trap, so it keeps a
// plain React `useState` (the value that drives it is a filter/window, not an open/close DOM
// contract) — the behaviour-`attach()` rewire in TASK-0007 applies to the frame's
// open/close/collapse/responsive overlays, which AppShell/Topbar/Sidebar/switchers already do.

import { useState } from 'react';

import { useUi } from '@ottili/foundation-ui';

import type { BreadcrumbItem } from './types.js';

export interface BreadcrumbsProps {
  readonly items: readonly BreadcrumbItem[];
  /** Overrides the default accessible name of the nav landmark. */
  readonly label?: string;
  /** Collapse the middle of a deep hierarchy that would otherwise wrap (v1 default: 4). */
  readonly maxItems?: number;
  /** Accessible name for the reveal button when collapsed (SoT §17.2). */
  readonly expandLabel?: string;
  /** Translates `labelKey` crumbs; defaults to echoing the key. */
  readonly translate?: (key: string) => string;
}

/**
 * Pure selection of the crumbs to render, given the collapse window.
 *
 * Exported so the collapse/reveal decision is unit-tested in a node environment (ch. 47/58: pure
 * logic is unit-tested, DOM rendering is the browser harness's job). A hierarchy only collapses
 * when it has at least a root, a middle level and the current page (>= 3 crumbs); the `maxItems`
 * window is clamped to a minimum of 2 so the trail never removes the root and the current page.
 * `expanded` reflects the caller's reveal state — when true the full trail is always returned.
 */
export function computeBreadcrumbWindow(
  items: readonly BreadcrumbItem[],
  maxItems: number,
  expanded: boolean,
): { readonly collapsed: boolean; readonly shown: readonly BreadcrumbItem[] } {
  const safeMax = Math.max(2, maxItems);
  // Only collapse a hierarchy with at least root + a middle level + the current page.
  const collapsed = !expanded && items.length > safeMax && items.length >= 3;
  // Keep the root and the last two: where you started and where you are (v1).
  const shown: readonly BreadcrumbItem[] = collapsed
    ? [items[0] as BreadcrumbItem, ...items.slice(-2)]
    : items;
  return { collapsed, shown };
}

/** Renders the trail; the last visible crumb is always `aria-current="page"`. */
export function Breadcrumbs({
  items,
  maxItems = 4,
  label,
  expandLabel,
  translate = (key: string) => key,
}: BreadcrumbsProps): React.ReactElement {
  const { translate: uiTranslate } = useUi();
  const navLabel = label ?? uiTranslate('foundation.navigation.breadcrumbs');
  const revealLabel = expandLabel ?? uiTranslate('foundation.navigation.show_all_breadcrumbs');
  const [expanded, setExpanded] = useState(false);
  const { collapsed, shown } = computeBreadcrumbWindow(items, maxItems, expanded);

  const crumbText = (item: BreadcrumbItem): string =>
    item.label ?? (item.labelKey === undefined ? '' : translate(item.labelKey));

  return (
    <nav className="shell-breadcrumbs" aria-label={navLabel}>
      <ol className="shell-breadcrumbs__list">
        {shown.map((item, index) => {
          const last = index === shown.length - 1;
          const showEllipsis = collapsed && index === 1;
          return (
            <li className="shell-breadcrumbs__item" key={`${crumbText(item)}-${index}`}>
              {showEllipsis ? (
                <>
                  <button
                    type="button"
                    className="shell-breadcrumbs__expand"
                    aria-label={revealLabel}
                    onClick={() => setExpanded(true)}
                  >
                    <span aria-hidden="true">…</span>
                  </button>
                  <span className="shell-breadcrumbs__separator" aria-hidden="true">
                    /
                  </span>
                </>
              ) : null}
              {item.href !== undefined && !last ? (
                <a className="shell-breadcrumbs__link" href={item.href}>
                  {crumbText(item)}
                </a>
              ) : (
                <span className="shell-breadcrumbs__current" aria-current={last ? 'page' : undefined}>
                  {crumbText(item)}
                </span>
              )}
              {!last ? (
                <span className="shell-breadcrumbs__separator" aria-hidden="true">
                  /
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export type { BreadcrumbItem };
