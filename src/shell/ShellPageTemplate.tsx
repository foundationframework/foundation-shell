'use client';
// @ottili/foundation-shell — subpath "./shell/ShellPageTemplate"
//
// Page templates (PLT-W1-62): list, detail, form, dashboard, settings. Each template owns the
// page's landmark structure (one h1 + descriptive title, a heading level, a region set) and
// nothing else — the content is a slot. This is what keeps every product page in this
// workspace from inventing its own heading hierarchy (WCAG 2.2 AA: one h1 per screen, and a
// descriptive title is what makes that h1 mean something to a screen reader).
//
// SSR-safe: no window/document at import time. Named exports only. No literal UI strings.

import { type ReactElement, type ReactNode } from 'react';
import { useUi } from '@ottili/foundation-ui';

export type ShellPageVariant =
  | 'list'
  | 'detail'
  | 'form'
  | 'dashboard'
  | 'settings'
  | 'blank';

export interface ShellPageTemplateProps {
  readonly variant: ShellPageVariant;
  /** The single h1 for the screen (WCAG 2.2 AA: one h1 + descriptive title). */
  readonly title: ReactNode;
  /** Short description under the heading; the "what this screen is" for a screen reader. */
  readonly description?: ReactNode;
  readonly children: ReactNode;
  /** Optional toolbar / actions row under the heading. */
  readonly actions?: ReactNode;
  /** Optional aside rail (detail pages, settings). */
  readonly aside?: ReactNode;
  readonly className?: string;
}

const REGION: Record<ShellPageVariant, string> = {
  list: 'page-list',
  detail: 'page-detail',
  form: 'page-form',
  dashboard: 'page-dashboard',
  settings: 'page-settings',
  blank: 'page-blank',
};

/**
 * A page template. The variant decides the landmark class and the heading level; the product
 * decides what goes inside. `title` is always an h1 — a page with two h1s is a page that has
// broken its heading hierarchy, and the template is the place to enforce that.
 */
export function ShellPageTemplate({
  variant,
  title,
  description,
  children,
  actions,
  aside,
  className,
}: ShellPageTemplateProps): ReactElement {
  const { translate } = useUi();
  const region = REGION[variant];
  // The page's region is named after the page: the title of the page is the name of the
  // page, and a region called "list page" would tell a screen-reader user nothing. A title
  // that is not a plain string (a title with an icon in it) falls back to the catalogue's
  // name for the main content — a name that exists in every locale, so the region is never
  // left unnamed and never carries a raw catalogue key.
  const landmarkLabel =
    typeof title === 'string' ? title : translate('foundation.navigation.main');

  return (
    <section
      className={`shell-page shell-page--${variant}${className ? ` ${className}` : ''}`}
      data-shell-region={region}
      data-page-variant={variant}
      aria-label={landmarkLabel}
    >
      {/* The blank variant has no header chrome (contract §12.9): its title is the region's name. */}
      {variant === 'blank' ? null : (
        <header className="shell-page__header">
          <h1 className="shell-page__title">{title}</h1>
          {description ? <p className="shell-page__description">{description}</p> : null}
          {actions ? <div className="shell-page__actions">{actions}</div> : null}
        </header>
      )}
      <div className="shell-page__body">
        <div className="shell-page__main">{children}</div>
        {aside ? <aside className="shell-page__aside" aria-label={translate('foundation.navigation.inspector')}>
          {aside}
        </aside> : null}
      </div>
    </section>
  );
}
