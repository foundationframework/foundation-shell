'use client';
// Blueprint ch. 42 — Shell family: Sidebar (SoT §15.4, §47.4). Ported from the v1 source
//   P/src/packages/foundation/shell/src/Sidebar.tsx, adapted to the v2 data shape.
//
// What v1's `ResolvedNavigationItem` was (a recursive tree with `id/labelKey/href/children/
// state/badge/favorite`), v2's `resolveNavigation` in @ottili/foundation-core returns as a *flat*
// list of `{ item, depth, href, permitted }`. So this port renders v2's flat list and rebuilds
// the nesting from `depth` — the GAP_AUDIT's "translate the port against v2's actual API" rule.
// It still only renders what it is handed: it does not fetch, filter or merge (that belongs to
// `resolveNavigation`). Roving arrow-key navigation over the visible tree is kept from v1 and
// registers the list as `data-ottili-behaviour="roving"` so behaviour.attach() enforces the
// keyboard contract instead of a per-component keydown handler.
//
// No badge/favorite wiring is ported yet: v2's `FoundationNavigationItem` does not carry a badge
// value or a favorite flag (they were v1 additions). If a later task needs them they belong on
// the v2 contract, not here (TASK-0008).

import { type KeyboardEvent as ReactKeyboardEvent, useCallback, useRef, type ReactNode } from 'react';

import type { ResolvedNavigationItem } from '@ottili/foundation-contracts/manifest';

/** A re-nested tree node, derived from the flat resolved list for correct `ul/li` semantics. */
interface TreeNode {
  readonly entry: ResolvedNavigationItem;
  readonly children: readonly TreeNode[];
}

/** Mutable pendant used only while the tree is wired up from depth; frozen into `TreeNode` at rest. */
interface BuildNode {
  readonly entry: ResolvedNavigationItem;
  children: TreeNode[];
}

/**
 * Rebuild the tree from v2's flat, depth-labelled list.
 *
 * Exported for the pure-logic unit tests (ch. 47/58: logic is unit-tested in node, rendering is
 * the browser harness's job); the component itself is the only other caller.
 */
export function buildTree(items: readonly ResolvedNavigationItem[]): readonly TreeNode[] {
  const roots: BuildNode[] = [];
  const stack: BuildNode[] = [];
  for (const entry of items) {
    const node: BuildNode = { entry, children: [] };
    while (stack.length > 0 && stack[stack.length - 1]!.entry.depth >= entry.depth) {
      stack.pop();
    }
    const parent = stack[stack.length - 1];
    if (parent !== undefined) parent.children.push(node);
    else roots.push(node);
    stack.push(node);
  }
  return roots.map((node) => ({ entry: node.entry, children: node.children }));
}

export interface ShellSidebarProps {
  /** The flat, resolved (permission-filtered) navigation from @ottili/foundation-core. */
  readonly items: readonly ResolvedNavigationItem[];
  readonly activeItemId?: string | null;
  readonly collapsed?: boolean;
  /** Translates a label key. Products pass their i18n `t`. */
  readonly translate: (key: string) => string;
  readonly onNavigate?: (item: ResolvedNavigationItem) => void;
  /** Rendered above the tree — favourites, recents (SoT §15.4). */
  readonly header?: ReactNode;
  readonly footer?: ReactNode;
  readonly labelKey?: string;
}

/**
 * Renders a resolved navigation tree. The list is roving-keyboard-navigable and registered with
 * behaviour.attach() (`data-ottili-behaviour="roving"`); collapsed mode keeps the labels in the
 * accessibility tree while hiding them visually.
 */
export function ShellSidebar({
  items,
  activeItemId,
  collapsed = false,
  translate,
  onNavigate,
  header,
  footer,
  labelKey = 'foundation.navigation.primary',
}: ShellSidebarProps): React.ReactElement {
  const listRef = useRef<HTMLUListElement | null>(null);
  const trees = buildTree(items);

  // Roving arrow-key navigation across the whole visible tree (SoT §15.4 "Keyboard").
  const onKeyDown = useCallback((event: ReactKeyboardEvent<HTMLUListElement>) => {
    const focusables = Array.from(
      listRef.current?.querySelectorAll<HTMLAnchorElement>('a[data-nav-item]') ?? [],
    );
    if (focusables.length === 0) return;
    const currentIndex = focusables.findIndex((element) => element === document.activeElement);
    let nextIndex: number | null = null;
    switch (event.key) {
      case 'ArrowDown':
        nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % focusables.length;
        break;
      case 'ArrowUp':
        nextIndex = currentIndex <= 0 ? focusables.length - 1 : currentIndex - 1;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = focusables.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    focusables[nextIndex ?? 0]?.focus();
  }, []);

  const renderNode = (node: TreeNode): React.ReactElement => {
    const { item, href, permitted } = node.entry;
    const label = translate(item.label_key);
    const active = item.id === activeItemId;
    const hasChildren = node.children.length > 0;

    return (
      <li key={item.id} className="shell-sidebar__item" data-depth={node.entry.depth}>
        {/* read_only / permission-gated entries are dropped by resolveNavigation, not hidden. */}
        <a
          data-nav-item
          href={href}
          className="shell-sidebar__link"
          data-active={active}
          aria-current={active ? 'page' : undefined}
          aria-expanded={hasChildren ? 'false' : undefined}
          onClick={(event) => {
            if (!permitted) {
              event.preventDefault();
              return;
            }
            onNavigate?.(node.entry);
          }}
        >
          {item.icon ? (
            <span className="shell-sidebar__icon" aria-hidden="true">
              {item.icon}
            </span>
          ) : null}
          <span className={collapsed ? 'shell-visually-hidden' : 'shell-sidebar__label'}>
            {label}
          </span>
        </a>
        {node.children.length > 0 ? (
          <ul className="shell-sidebar__children" role="group">
            {node.children.map((child) => renderNode(child))}
          </ul>
        ) : null}
      </li>
    );
  };

  return (
    <div className="shell-sidebar" data-collapsed={collapsed}>
      {header ? <div className="shell-sidebar__header">{header}</div> : null}
      <ul
        className="shell-sidebar__list"
        ref={listRef}
        onKeyDown={onKeyDown}
        aria-label={translate(labelKey)}
        data-ottili-behaviour="roving"
      >
        {trees.map((node) => renderNode(node))}
      </ul>
      {footer ? <div className="shell-sidebar__footer">{footer}</div> : null}
    </div>
  );
}
