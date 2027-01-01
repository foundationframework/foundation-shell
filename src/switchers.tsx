'use client';
// Blueprint ch. 42 — Shell family: company and product switchers (SoT §11.3, §11.5).
//   Ported from v1 P/src/packages/foundation/shell/src/switchers.tsx, with the switch logic
//   rewired per TASK-0007: the company route is computed by this repo's already-ported
//   @ottili/foundation-core/navigation `planCompanySwitch` — the switcher only *renders* the plan,
//   it never reimplements what a switch does to the current route.
//
// Open/close is behaviour-driven, not React state: the trigger declares `data-ottili-controls`,
// a click flips `openOverlay`/`closeOverlay`, and the consumer's `attach()` enforces the menu
// keyboard contract, Escape-to-close and focus restore — the pattern established by foundation-ui's
// other overlay primitives. The only React state kept is the search query (a filter value, not an
// open/close/collapse decision). Rich rows render in a shell-owned dropdown because foundation-ui's
// `Menu` is labelKey-only; the overlay still walks the `data-ottili-layer`/`data-ottili-behaviour`
// contract attach() reads.

import { useId, useMemo, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';

import { Avatar, Badge, Dialog, useUi } from '@ottili/foundation-ui';
import { planCompanySwitch, type CompanySwitchPlan } from '@ottili/foundation-core/navigation';
import { closeOverlay, openOverlay } from '@ottili/foundation-ui/behaviour';

import type { CompanySummary, ProductSummary } from './types.js';

/** Overridable, customer-visible strings (§17.2) plus the confirmation-dialog wording. */
export interface CompanySwitcherLabels {
  readonly menuLabel?: string;
  readonly searchLabel?: string;
  readonly searchPlaceholder?: string;
  readonly currentBadge?: string;
  readonly unavailableBadge?: string;
  readonly unavailableReason?: string;
  readonly noMatch?: string;
  readonly confirmTitle?: string;
  readonly confirmBody?: string;
  readonly confirmLabel?: string;
}

interface SwitcherContext {
  readonly id: string;
  /** Flip the behaviour overlay open/closed. Call from the trigger's onClick. */
  readonly toggle: (event: ReactMouseEvent<HTMLElement>) => void;
}

interface SwitcherMenuProps {
  readonly id: string;
  readonly renderTrigger: (context: SwitcherContext) => ReactNode;
  readonly children: ReactNode;
}

/**
 * A behaviour-attached dropdown: the trigger (rendered by `renderTrigger`) toggles
 * `openOverlay`/`closeOverlay`, and the menu overlay declares `data-ottili-layer` +
 * `data-ottili-behaviour="menu"` so attach() provides the roving tab index, Escape-to-close and
 * focus restore. No React open state — the DOM attributes are the source of truth.
 */
function SwitcherMenu({ id, renderTrigger, children }: SwitcherMenuProps): React.ReactElement {
  const toggle = (event: ReactMouseEvent<HTMLElement>): void => {
    event.preventDefault();
    const controller = event.currentTarget;
    const open = controller.getAttribute('aria-expanded') === 'true';
    if (open) closeOverlay(id);
    else openOverlay(id, controller);
  };

  return (
    <>
      {renderTrigger({ id, toggle })}
      <div
        id={id}
        className="shell-switcher__menu"
        role="menu"
        data-ottili-layer="dropdown"
        data-ottili-behaviour="menu"
        hidden
      >
        {children}
      </div>
    </>
  );
}

export interface CompanySwitcherProps {
  readonly companies: readonly CompanySummary[];
  readonly currentCompany: CompanySummary;
  readonly currentPathname: string;
  readonly productDefaultPath: string;
  /** Blocks the switch behind a confirmation when a form is dirty (SoT §11.3). */
  readonly hasUnsavedChanges?: boolean;
  readonly onSwitch: (plan: CompanySwitchPlan, company: CompanySummary) => void;
  /** Adds "Switch account" to the footer (SoT §12.7). */
  readonly onSwitchAccount?: () => void;
  /** Companies the actor can see but not enter — suspended, pending invitation. */
  readonly unavailableCompanyIds?: readonly string[];
  readonly label?: string;
  readonly labels?: CompanySwitcherLabels;
}

export function CompanySwitcher({
  companies,
  currentCompany,
  currentPathname,
  productDefaultPath,
  hasUnsavedChanges = false,
  onSwitch,
  onSwitchAccount,
  unavailableCompanyIds = [],
  label,
  labels,
}: CompanySwitcherProps): React.ReactElement {
  const id = useId();
  const { translate } = useUi();
  const text: Required<CompanySwitcherLabels> = {
    menuLabel: labels?.menuLabel ?? translate('foundation.navigation.switch_company'),
    searchLabel: labels?.searchLabel ?? translate('foundation.navigation.search_companies'),
    searchPlaceholder: labels?.searchPlaceholder ?? translate('foundation.navigation.find_company'),
    currentBadge: labels?.currentBadge ?? translate('foundation.navigation.current'),
    unavailableBadge: labels?.unavailableBadge ?? translate('foundation.navigation.unavailable'),
    unavailableReason:
      labels?.unavailableReason ?? translate('foundation.navigation.unavailable_reason'),
    noMatch: labels?.noMatch ?? translate('foundation.navigation.no_company_match'),
    confirmTitle: labels?.confirmTitle ?? translate('foundation.navigation.confirm_leave_title'),
    confirmBody: labels?.confirmBody ?? translate('foundation.navigation.confirm_leave_body'),
    confirmLabel: labels?.confirmLabel ?? translate('foundation.navigation.confirm_leave_commit'),
  };
  const kindLabel = label ?? translate('foundation.navigation.company_switcher');
  const [query, setQuery] = useState('');
  const [pending, setPending] = useState<{
    readonly company: CompanySummary;
    readonly plan: CompanySwitchPlan;
  } | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length === 0) return companies;
    return companies.filter(
      (company) =>
        company.display_name.toLowerCase().includes(q) ||
        company.slug.toLowerCase().includes(q),
    );
  }, [companies, query]);

  const request = (company: CompanySummary): void => {
    if (unavailableCompanyIds.includes(company.company_id)) return;
    const plan = planCompanySwitch({
      currentPathname,
      targetSlug: company.slug,
      productDefaultPath,
      hasUnsavedChanges,
    });
    closeOverlay(id);
    if (plan.requiresUnsavedConfirmation) {
      setPending({ company, plan });
      return;
    }
    onSwitch(plan, company);
  };

  return (
    <>
      <SwitcherMenu
        id={id}
        renderTrigger={({ id: triggerId, toggle }) => (
          <button
            type="button"
            className="shell-switcher__trigger"
            data-switcher="company"
            aria-label={text.menuLabel}
            aria-haspopup="menu"
            aria-expanded="false"
            aria-controls={triggerId}
            data-ottili-controls={triggerId}
            onClick={toggle}
          >
            <Avatar name={currentCompany.display_name} />
            <span className="shell-switcher__kind">{kindLabel}</span>
            <span className="shell-switcher__name">{currentCompany.display_name}</span>
          </button>
        )}
      >
        <div className="shell-switcher__search">
          <label className="shell-visually-hidden" htmlFor={`${id}-search`}>
            {text.searchLabel}
          </label>
          <input
            id={`${id}-search`}
            type="search"
            placeholder={text.searchPlaceholder}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="shell-switcher__search-input"
          />
        </div>
        <ul className="shell-switcher__list">
          {filtered.map((company) => {
            const unavailable = unavailableCompanyIds.includes(company.company_id);
            const current = company.company_id === currentCompany.company_id;
            // An unavailable row is `aria-disabled`, not `disabled`, so a screen-reader user can
            // tab to it and hear both the disabled state and the reason — `disabled` would drop
            // it from the tab order and mute its content entirely (ch. 55).
            const reasonId = unavailable ? `${id}-company-${company.company_id}-reason` : undefined;
            return (
              <li key={company.company_id} role="none">
                <button
                  type="button"
                  role="menuitem"
                  className="shell-switcher__row"
                  aria-disabled={unavailable ? 'true' : undefined}
                  aria-describedby={reasonId}
                  onClick={() => request(company)}
                >
                  <Avatar name={company.display_name} />
                  <span className="shell-switcher__row-text">
                    <span className="shell-switcher__row-name">{company.display_name}</span>
                    <span className="shell-switcher__row-meta">{company.slug}</span>
                  </span>
                  {current ? <Badge intent="informative">{text.currentBadge}</Badge> : null}
                  {unavailable ? <Badge intent="warning">{text.unavailableBadge}</Badge> : null}
                  {reasonId ? (
                    <span id={reasonId} className="shell-visually-hidden">
                      {text.unavailableReason}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
        {filtered.length === 0 ? <p className="shell-switcher__empty">{text.noMatch}</p> : null}
        {onSwitchAccount ? (
          <div className="shell-switcher__footer">
            <button
              type="button"
              className="shell-switcher__footer-item"
              onClick={onSwitchAccount}
            >
              {translate('foundation.navigation.switch_account')}
            </button>
          </div>
        ) : null}
      </SwitcherMenu>

      <Dialog
        id={`${id}-confirm`}
        title={text.confirmTitle}
        destructive
        open={pending !== null}
        actions={
          <>
            <button
              type="button"
              className="shell-switcher__confirm-dismiss"
              data-ottili-action="dismiss"
              onClick={() => setPending(null)}
            >
              {translate('foundation.action.cancel')}
            </button>
            <button
              type="button"
              className="shell-switcher__confirm-commit"
              onClick={() => {
                if (pending !== null) onSwitch(pending.plan, pending.company);
                setPending(null);
              }}
            >
              {text.confirmLabel}
            </button>
          </>
        }
      >
        <p className="shell-switcher__confirm-body">{text.confirmBody}</p>
      </Dialog>
    </>
  );
}

export interface ProductSwitcherProps {
  readonly products: readonly ProductSummary[];
  readonly currentProductId: string;
  readonly onNavigate?: (product: ProductSummary, href: string) => void;
  readonly label?: string;
  readonly translate?: (key: string) => string;
}

export function ProductSwitcher({
  products,
  currentProductId,
  onNavigate,
  label,
  translate = (key) => key,
}: ProductSwitcherProps): React.ReactElement {
  const id = useId();
  const { translate: uiTranslate } = useUi();
  const kindLabel = label ?? uiTranslate('foundation.navigation.product');
  const switchLabel = uiTranslate('foundation.navigation.switch_product');
  const currentBadge = uiTranslate('foundation.navigation.current');
  const current = products.find((product) => product.product_id === currentProductId);

  return (
    <SwitcherMenu
      id={id}
      renderTrigger={({ id: triggerId, toggle }) => (
        <button
          type="button"
          className="shell-switcher__trigger"
          data-switcher="product"
          aria-label={switchLabel}
          aria-haspopup="menu"
          aria-expanded="false"
          aria-controls={triggerId}
          data-ottili-controls={triggerId}
          onClick={toggle}
        >
          <span className="shell-switcher__kind">{kindLabel}</span>
          <span className="shell-switcher__name">
            {current ? translate(current.name_key) : currentProductId}
          </span>
        </button>
      )}
    >
      <ul className="shell-switcher__list">
        {products.map((product) => {
          const isCurrent = product.product_id === currentProductId;
          return (
            <li key={product.product_id} role="none">
              <button
                type="button"
                role="menuitem"
                className="shell-switcher__row"
                onClick={() => onNavigate?.(product, product.product_id)}
              >
                <span className="shell-switcher__row-text">
                  <span className="shell-switcher__row-name">{translate(product.name_key)}</span>
                  {product.description_key ? (
                    <span className="shell-switcher__row-meta">
                      {translate(product.description_key)}
                    </span>
                  ) : null}
                </span>
                {isCurrent ? <Badge intent="informative">{currentBadge}</Badge> : null}
              </button>
            </li>
          );
        })}
      </ul>
    </SwitcherMenu>
  );
}
