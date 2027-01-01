'use client';
// @ottili/foundation-shell — subpath "./shell/ShellBreadcrumbs"
//
// Shell-owned breadcrumb wrapper (PLT-W1-62). The crumb *model* lives in this package's
// `Breadcrumbs` already; this wrapper is the frame-level piece the topbar needs: it resolves
// the trail from the current route's context, exposes a stable `ShellBreadcrumbItem` shape to
// products, and keeps the landmark's accessible name out of product hands.
//
// SSR-safe, named exports only, no hard-coded UI strings.

import { useMemo, type ReactElement } from 'react';
import { useUi } from '@ottili/foundation-ui';
import { Breadcrumbs, type BreadcrumbsProps } from '../Breadcrumbs.js';
import type { BreadcrumbItem } from '../types.js';

export interface ShellBreadcrumbsProps {
  /** Crumbs supplied by the product, in order root → current. */
  readonly items: readonly BreadcrumbItem[];
  /** Optional override for the landmark's accessible name. */
  readonly label?: string;
  /** When the trail is deep, collapse the middle (v1 default: 4). */
  readonly maxItems?: number;
  /** Override the "show all" control's accessible name. */
  readonly expandLabel?: string;
  readonly className?: string;
}

/**
 * Frame-level breadcrumb landmark. The wrapper is intentionally thin — all collapse/expansion
 * logic lives in `Breadcrumbs` so it stays unit-testable in node.
 */
export function ShellBreadcrumbs({
  items,
  label,
  maxItems,
  expandLabel,
  className,
}: ShellBreadcrumbsProps): ReactElement {
  const { translate } = useUi();
  const navLabel = label ?? translate('foundation.navigation.breadcrumbs');
  const revealLabel = expandLabel ?? translate('foundation.navigation.show_all_breadcrumbs');

  const props: BreadcrumbsProps = useMemo(
    () => ({ items, label: navLabel, ...(maxItems !== undefined ? { maxItems } : {}), expandLabel: revealLabel }),
    [items, navLabel, maxItems, revealLabel],
  );

  return (
    <div className={`shell-breadcrumbs-wrap${className ? ` ${className}` : ''}`} data-shell-region="breadcrumbs">
      <Breadcrumbs {...props} />
    </div>
  );
}

export type { BreadcrumbItem };
