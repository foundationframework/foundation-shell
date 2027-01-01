'use client';
// Blueprint ch. 42 — Shell family: ContentArea is the frame's content region.
//
// The shell draws four regions: topbar, sidebar, content, inspector. Three of them were
// components; the content region was a bare `<main className="shell-main">` written inline in
// `AppShell.tsx`. That is the shape that lets a product grow its own main region: nothing in
// the type system says "the content region is this", so a page that needs a wide canvas
// writes a `<main>` of its own and the document ends up with two.
//
// `ContentArea` is that region as a component. `AppShell` renders it, so the document has
// exactly one `<main>`; a product that needs the same region outside the shell (a kiosk, a
// print view, an embedded module) composes `ContentArea` rather than inventing a fifth
// `<main>`.

import type { ReactElement, ReactNode } from 'react';

import { classNames as cx } from '@ottili/foundation-ui';

/**
 * The width constraint of the content column.
 *
 * `default` is the frame's working width, which the shell already sets. `full` is for a canvas
 * that manages its own measure — a board, a timeline, a map — and gives the column the whole
 * frame.
 */
export type ContentWidth = 'default' | 'full';

/**
 * Who owns the vertical scroll.
 *
 * `page` is the default: the document scrolls and the shell's regions stay put, which is what
 * a topbar that must remain visible means. `region` is for a page whose content is taller
 * than the viewport and must scroll inside the frame — a board, a log, a long record — where
 * the topbar and the sidebar stay exactly where they are.
 */
export type ContentScroll = 'page' | 'region';

export interface ContentAreaProps {
  /** The id the shell's skip link targets. Must be unique in the document. */
  readonly id: string;
  /**
   * The landmark's accessible name.
   *
   * A `<main>` without a name is a landmark with nothing to announce; the shell supplies
   * `foundation.navigation.main` and a product may override it.
   */
  readonly label: string;
  readonly children?: ReactNode;
  readonly width?: ContentWidth;
  readonly scroll?: ContentScroll;
  /**
   * `-1` makes the region focusable so the skip link can move focus to it. It stays out of the
   * tab order: the region is a target, not a stop.
   */
  readonly tabIndex?: number;
  readonly className?: string;
}

/**
 * The shell's content region: the one `<main>` of the document.
 *
 * **Accessibility.** `<main>` is the landmark that tells a screen-reader user they have left
 * the navigation and entered the page's content, and it must be exactly one per document. The
 * region carries `aria-label` so it announces *what* content it holds, and `tabIndex={-1}` so
 * the shell's "skip to content" link can move focus into it — a skip link that scrolls the
 * viewport but leaves focus in the navigation is a skip link that does not skip.
 *
 * The width constraint is applied through `data-ottili-content-width` rather than an inline
 * style, so a tenant's theme can widen the column without a component change.
 */
export function ContentArea(props: ContentAreaProps): ReactElement {
  return (
    <main
      id={props.id}
      className={cx('shell-main', 'ottili-content-area', props.className)}
      aria-label={props.label}
      tabIndex={props.tabIndex ?? -1}
      data-ottili-content-width={props.width ?? 'default'}
      data-ottili-content-scroll={props.scroll ?? 'page'}
    >
      {props.children}
    </main>
  );
}
