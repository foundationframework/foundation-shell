'use client';
// @ottili/foundation-shell — navigation/PageFrame
//
// The one wrapper of every standard page. A module that contributes a page (see
// `page-contribution.ts`) writes the content; the frame writes everything around it:
//
//   * the page region and its single `h1`, from `title_key` (through `ShellPageTemplate`),
//   * the states — loading (a skeleton the shape of the page), empty (with its reason and the
//     next action), failed (retry), permission denied (what to ask for, and of whom), stale (how
//     old, refresh) and degraded — through `FeatureStateView`, so a permission denial and an
//     empty list never look alike,
//   * focus: when the page changes, the focus moves to the heading, so a keyboard or screen-reader
//     user lands on the new page instead of on the link they just activated.
//
// What it does NOT do, on purpose: the skip link, the `main` landmark and the `nav` landmark
// belong to `AppShell`, once per document. A frame renders inside `main`; it never opens a second
// one. A page declared `frame: custom` is handed through untouched.
//
// All copy comes from the catalogue (the state panel) or from keys the caller passes in
// (`title_key`, `reason_key`, `emptyAction.labelKey`). The frame owns no literal string.
//
// SSR-safe: no window/document at import time, effects only.

import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { presentState } from '@ottili/foundation-design/states';
import type { FeatureState } from '@ottili/foundation-contracts/renderer';
import { Button, FeatureStateView, LoadingLayout, Skeleton, useUi } from '@ottili/foundation-ui';
import { ShellPageTemplate } from '../shell/ShellPageTemplate.js';
import type { PageContribution } from './page-contribution.js';
import { isFramedByShell, skeletonFor, templateFor } from './page-frame-model.js';

export interface PageFrameProps {
  /** The contributed page (only the fields the frame needs). */
  readonly page: Pick<PageContribution, 'id' | 'title_key' | 'page_type' | 'frame'>;
  /** Default `ready`. Use `resolveState` from `@ottili/foundation-design/states` to combine several. */
  readonly state?: FeatureState;
  readonly children?: ReactNode;
  readonly description?: ReactNode;
  readonly actions?: ReactNode;
  readonly aside?: ReactNode;
  /** failed, stale, degraded, partial: retry or refresh. */
  readonly onRetry?: () => void;
  /** permission_denied: ask for access. */
  readonly onRequestAccess?: () => void;
  /** entitlement_locked: upgrade. */
  readonly onUpgrade?: () => void;
  /** offline: reconnect. */
  readonly onConnect?: () => void;
  /** A support reference quoted to a service desk; never the raw error. */
  readonly supportId?: string;
  /** The next step of an `empty` page ("create the first order"). The label is a catalogue key. */
  readonly emptyAction?: { readonly labelKey: string; readonly onAction: () => void };
  /** Move the focus to the heading when `page.id` changes. Default true. */
  readonly focusOnPageChange?: boolean;
}

export function PageFrame(props: PageFrameProps): ReactElement {
  const { page } = props;
  const { translate } = useUi();
  const state: FeatureState = props.state ?? { state: 'ready' };
  const rootRef = useRef<HTMLDivElement | null>(null);
  const focusOnPageChange = props.focusOnPageChange !== false;
  const framed = isFramedByShell(page.frame);

  useEffect(() => {
    if (!framed || !focusOnPageChange) return;
    const root = rootRef.current;
    if (root === null) return;
    const active = root.ownerDocument.activeElement;
    // Never take the focus away from something the user is already working in on this page.
    if (active !== null && active !== root.ownerDocument.body && root.contains(active)) return;
    const heading = root.querySelector('h1');
    if (heading === null) return;
    if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
  }, [page.id, framed, focusOnPageChange]);

  if (!framed) {
    return (
      <div data-page-id={page.id} data-frame="custom" className="shell-page-frame shell-page-frame--custom">
        {props.children}
      </div>
    );
  }

  const handlers = {
    ...(props.onRetry === undefined ? {} : { onRetry: props.onRetry }),
    ...(props.onRequestAccess === undefined ? {} : { onRequestAccess: props.onRequestAccess }),
    ...(props.onUpgrade === undefined ? {} : { onUpgrade: props.onUpgrade }),
    ...(props.onConnect === undefined ? {} : { onConnect: props.onConnect }),
    ...(props.supportId === undefined ? {} : { supportId: props.supportId }),
  };
  const shape = skeletonFor(page.page_type);

  const body: ReactNode =
    state.state === 'loading' ? (
      <LoadingLayout labelKey={presentState(state).titleKey}>
        <Skeleton variant={shape.variant} lines={shape.lines} />
      </LoadingLayout>
    ) : (
      <FeatureStateView state={state} {...handlers}>
        {props.children}
      </FeatureStateView>
    );

  const nextAction =
    state.state === 'empty' && props.emptyAction !== undefined ? (
      <div className="shell-page-frame__next-action">
        <Button variant="primary" labelKey={props.emptyAction.labelKey} onClick={props.emptyAction.onAction} />
      </div>
    ) : null;

  const template = {
    ...(props.description === undefined ? {} : { description: props.description }),
    ...(props.actions === undefined ? {} : { actions: props.actions }),
    ...(props.aside === undefined ? {} : { aside: props.aside }),
  };

  return (
    <div
      ref={rootRef}
      className="shell-page-frame"
      data-page-id={page.id}
      data-page-type={page.page_type}
      data-frame="standard"
      data-page-state={state.state}
    >
      <ShellPageTemplate variant={templateFor(page.page_type)} title={translate(page.title_key)} {...template}>
        {body}
        {nextAction}
      </ShellPageTemplate>
    </div>
  );
}
