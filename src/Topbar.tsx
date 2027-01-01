'use client';
// Blueprint ch. 42 — Shell family: Topbar (SoT §15.3). Ported from the v1 source
//   P/src/packages/foundation/shell/src/Topbar.tsx.
//
// The v1 topbar took a fixed set of *global* slots and nothing else (SoT §3.3 records how the
// legacy topbar failed by accumulating every product's actions). This port keeps that structural
// rule. The company/product switchers and the account menu are slots the caller fills with this
// package's `switchers` or their own trigger. Icon-only actions stay plain buttons carrying an
// accessible name and a glyph, because v2's `IconButton` is behaviour-driven (no `onClick`) and
// these call the caller's callback directly. No domain content is baked in (ch. 53).

import type { ReactNode } from 'react';

import { useUi } from '@ottili/foundation-ui';
import { Icon } from '@ottili/foundation-ui/icons';

export interface TopbarProps {
  /** Brand mark and product name — the only branding surface in the shell (§18). */
  readonly brand: ReactNode;
  readonly companySwitcher?: ReactNode;
  readonly productSwitcher?: ReactNode;
  /** Opens the Command Palette. Rendered as a field on desktop, an icon on mobile. */
  readonly onOpenSearch?: () => void;
  readonly searchLabel?: string;
  readonly searchHint?: string;
  readonly onOpenQuickCreate?: () => void;
  readonly notifications?: ReactNode;
  readonly onOpenHelp?: () => void;
  readonly account?: ReactNode;
  /** Rendered between the switchers and the search field — environment chips, status. */
  readonly center?: ReactNode;
}

function IconAction(props: {
  readonly label: string;
  readonly glyph: string;
  readonly onClick: () => void;
}): React.ReactElement {
  return (
    <button
      type="button"
      className="shell-topbar__icon-action"
      aria-label={props.label}
      onClick={props.onClick}
    >
      <span aria-hidden="true">{props.glyph}</span>
    </button>
  );
}

export function Topbar({
  brand,
  companySwitcher,
  productSwitcher,
  onOpenSearch,
  searchLabel,
  searchHint = '⌘K',
  onOpenQuickCreate,
  notifications,
  onOpenHelp,
  account,
  center,
}: TopbarProps): React.ReactElement {
  const { translate } = useUi();
  const resolvedSearchLabel = searchLabel ?? translate('foundation.navigation.search');
  return (
    <>
      {brand}
      {companySwitcher ? (
        <>
          <span className="shell-topbar__divider" aria-hidden="true" />
          {companySwitcher}
        </>
      ) : null}
      {productSwitcher}
      {center}

      <span className="shell-topbar__spacer" />

      {onOpenSearch ? (
        <button type="button" className="shell-topbar__search" onClick={onOpenSearch}>
          <span className="shell-topbar__search-glyph" aria-hidden="true">
            <Icon name="search" size={18} />
          </span>
          <span>{resolvedSearchLabel}</span>
          <kbd className="shell-topbar__search-hint">{searchHint}</kbd>
        </button>
      ) : null}

      {onOpenQuickCreate || notifications || onOpenHelp || account ? (
        <div className="shell-topbar__group">
          {onOpenQuickCreate ? (
            <IconAction
              label={translate('foundation.navigation.create')}
              glyph="+"
              onClick={() => onOpenQuickCreate()}
            />
          ) : null}
          {notifications}
          {onOpenHelp ? (
            <IconAction
              label={translate('foundation.navigation.help')}
              glyph="?"
              onClick={() => onOpenHelp()}
            />
          ) : null}
          {account}
        </div>
      ) : null}
    </>
  );
}

export interface BrandProps {
  readonly productName: string;
  readonly href?: string;
  readonly companyName?: string;
  readonly monogram?: string;
}

/** The only branding surface in the shell (§18). Domain-free: just a product name + monogram. */
export function Brand({
  productName,
  href = '/',
  companyName,
  monogram,
}: BrandProps): React.ReactElement {
  return (
    <a className="shell-topbar__brand" href={href}>
      <span className="shell-topbar__logo" aria-hidden="true">
        {monogram ?? productName.slice(0, 1).toUpperCase()}
      </span>
      <span className="shell-topbar__product">{productName}</span>
      {companyName ? <span className="shell-visually-hidden">{companyName}</span> : null}
    </a>
  );
}
