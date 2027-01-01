'use client';
// Blueprint ch. 42 — Shell family: MobileNav (SoT §47.4). Ported from the v1 source
//   P/src/packages/foundation/ui/src/navigation/MobileNav.tsx, with the ch. 56 requirement from
//   TASK-0008 added:
//
//   v1 was a plain vertical list — mobile presentation was the page's job. Per ch. 56
//   (Responsive Behavior) MobileNav now owns the narrow-breakpoint pattern itself: it derives
//   its viewport class from `@ottili/foundation-ui/breakpoints`' `resolveViewportClass` and,
//   when `mobile`, presents the items as a full-screen overlay (one primary pane) with a
//   top/bottom navigation bar instead of the plain `nav` list. Desktop/tablet keep v1's list.

import { useEffect, useState, type HTMLAttributes, type ReactNode } from 'react';

import { MOBILE_MAX_WIDTH, resolveViewportClass } from '@ottili/foundation-ui/breakpoints';
import { useUi } from '@ottili/foundation-ui';

/** Customer-visible defaults route through the canonical catalogue (ch. 57). */
const OPEN_MENU_KEY = 'foundation.navigation.open_menu';
const CLOSE_MENU_KEY = 'foundation.navigation.close_menu';

export interface MobileNavItem {
  id: string;
  label: ReactNode;
  href?: string;
  onClick?: () => void;
  current?: boolean;
  icon?: ReactNode;
}

export interface MobileNavSlots {
  readonly header?: ReactNode;
  readonly footer?: ReactNode;
}

export interface MobileNavProps extends HTMLAttributes<HTMLElement> {
  items: readonly MobileNavItem[];
  /** Accessible name for the navigation. */
  label: string;
  /** Top/bottom bar slots for the narrow-viewport overlay (ch. 56). */
  slots?: MobileNavSlots;
  /**
   * Force a viewport class instead of measuring the window. Pass this when the caller already
   * resolved the breakpoint (so SSR and hydration agree); when omitted MobileNav measures
   * `window.innerWidth` through `resolveViewportClass`.
   */
  viewportClass?: 'mobile' | 'tablet' | 'desktop';
  className?: string;
}
function useViewportClass(
  forced?: MobileNavProps['viewportClass'],
): 'mobile' | 'tablet' | 'desktop' {
  const [view, setView] = useState<'mobile' | 'tablet' | 'desktop'>(() =>
    forced ?? resolveViewportClass(globalThis.window?.innerWidth ?? MOBILE_MAX_WIDTH + 1),
  );

  useEffect(() => {
    if (forced !== undefined) {
      setView(forced);
      return;
    }
    const sync = (): void => setView(resolveViewportClass(window.innerWidth));
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, [forced]);

  return view;
}

/**
 * The mobile navigation list. On narrow viewports (ch. 56: the `mobile` class from
 * `resolveViewportClass`) the items become a full-screen overlay pane with a top/bottom bar;
 * on wider viewports it renders the v1 vertical list.
 */
export function MobileNav({
  items,
  label,
  viewportClass,
  className,
  slots,
  ...rest
}: MobileNavProps): React.ReactElement {
  const { translate } = useUi();
  const view = useViewportClass(viewportClass);
  const [open, setOpen] = useState(false);

  const navClass = ['shell-mobile-nav', className ?? ''].filter(Boolean).join(' ');
  const mobile = view === 'mobile';

  if (!mobile) {
    return (
      <nav className={navClass} aria-label={label} data-viewport-class={view} {...rest}>
        {items.map((item) => {
          const content = (
            <>
              {item.icon ? <span aria-hidden="true">{item.icon}</span> : null}
              {item.label}
            </>
          );
          return item.href ? (
            <a
              key={item.id}
              className="shell-mobile-nav__item"
              href={item.href}
              aria-current={item.current ? 'page' : undefined}
            >
              {content}
            </a>
          ) : (
            <button
              key={item.id}
              type="button"
              className="shell-mobile-nav__item"
              onClick={item.onClick}
              aria-current={item.current ? 'page' : undefined}
            >
              {content}
            </button>
          );
        })}
      </nav>
    );
  }

  // Narrow breakpoint: one primary pane as a full-screen overlay with a top/bottom bar (ch. 56).
  return (
    <div className={navClass} data-viewport-class={view} data-mobile-nav-overlay={open}>
      <div className="shell-mobile-nav__bar">
        {slots?.header}
        <button
          type="button"
          className="shell-mobile-nav__toggle"
          aria-label={open ? translate(CLOSE_MENU_KEY) : translate(OPEN_MENU_KEY)}
          aria-expanded={open}
          onClick={() => setOpen((previous) => !previous)}
        >
          <span aria-hidden="true">{open ? '✕' : '☰'}</span>
          <span aria-hidden="true">{open ? translate(CLOSE_MENU_KEY) : translate(OPEN_MENU_KEY)}</span>
        </button>
      </div>
      {open ? (
        <div className="shell-mobile-nav__overlay" role="dialog" aria-label={label} aria-modal="true">
          {slots?.header ? <div className="shell-mobile-nav__overlay-header">{slots.header}</div> : null}
          <nav className="shell-mobile-nav__list" aria-label={label} {...rest}>
            {items.map((item) => {
              const content = (
                <>
                  {item.icon ? <span aria-hidden="true">{item.icon}</span> : null}
                  {item.label}
                </>
              );
              return item.href ? (
                <a
                  key={item.id}
                  className="shell-mobile-nav__item"
                  href={item.href}
                  aria-current={item.current ? 'page' : undefined}
                  data-nav-pane
                >
                  {content}
                </a>
              ) : (
                <button
                  key={item.id}
                  type="button"
                  className="shell-mobile-nav__item"
                  onClick={item.onClick}
                  aria-current={item.current ? 'page' : undefined}
                  data-nav-pane
                >
                  {content}
                </button>
              );
            })}
          </nav>
          {slots?.footer ? <div className="shell-mobile-nav__overlay-footer">{slots.footer}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
