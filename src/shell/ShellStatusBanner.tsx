'use client';
// @ottili/foundation-shell — subpath "./shell/ShellStatusBanner"
//
// Offline / degraded / maintenance banners (PLT-W1-62). A thin wrapper around foundation-ui's
// `Banner` that owns the shell's three degradation states and nothing else: it maps a
// connectivity state to a banner intent and a message key, and it exposes the dismiss control
// so the actor can clear a transient banner. The banner is a live region (`role="status"` on
// the underlying Banner), so a screen reader announces the change without focus moving.
//
// SSR-safe: no window/document at import time. Named exports only. No literal UI strings.

import { type ReactElement, useEffect, useRef } from 'react';
import { Banner, useUi } from '@ottili/foundation-ui';

import { resolveLabel } from './labels.js';

export type ShellConnectivity = 'online' | 'degraded' | 'maintenance' | 'offline';

export interface ShellStatusBannerLabels {
  readonly offline: string;
  readonly degraded: string;
  readonly maintenance: string;
}

const DEFAULT_LABELS: ShellStatusBannerLabels = {
  offline: 'You are offline',
  degraded: 'Reduced service',
  maintenance: 'Maintenance in progress',
};

export interface ShellStatusBannerProps {
  /** Current connectivity state. `online` renders nothing. */
  readonly state: ShellConnectivity;
  /** Optional override for the body copy (e.g. a named dependency). */
  readonly body?: string;
  readonly onDismiss?: () => void;
  readonly labels?: Partial<ShellStatusBannerLabels>;
  readonly className?: string;
}

const INTENT: Record<ShellConnectivity, 'neutral' | 'warning' | 'danger' | 'informative'> = {
  online: 'neutral',
  offline: 'danger',
  degraded: 'warning',
  maintenance: 'informative',
};

const BODY_KEY: Record<ShellConnectivity, string | undefined> = {
  online: undefined,
  offline: 'foundation.state.offline.body',
  degraded: 'foundation.state.degraded.body',
  maintenance: 'foundation.state.maintenance.body',
};

/**
 * The banner. `online` renders nothing — a banner that shows itself when there is nothing to
 * show is the failure mode this component exists to prevent.
 */
export function ShellStatusBanner({
  state,
  body,
  onDismiss,
  labels,
  className,
}: ShellStatusBannerProps): ReactElement | null {
  const { translate } = useUi();
  const wrapper = useRef<HTMLDivElement>(null);

  // The design system's `Banner` owns the dismiss control — it is styled and it sits where a
  // dismiss control belongs — but it renders that button without a handler, and the
  // behaviour layer's dismiss rule only closes a layer, so the button on its own is a dead
  // control: the actor clicks it and nothing happens. The wrapper listens for the control
  // and hands the dismissal to the product that owns the connectivity state.
  useEffect(() => {
    const node = wrapper.current;
    if (node === null || onDismiss === undefined) return undefined;
    const onClick = (event: MouseEvent): void => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest('[data-ottili-action="dismiss"]') === null) return;
      onDismiss();
    };
    node.addEventListener('click', onClick);
    return () => node.removeEventListener('click', onClick);
  }, [onDismiss]);

  if (state === 'online') return null;
  const copy: Required<ShellStatusBannerLabels> = {
    offline: resolveLabel(labels?.offline, 'foundation.state.offline.title', translate, DEFAULT_LABELS.offline),
    degraded: resolveLabel(labels?.degraded, 'foundation.state.degraded.title', translate, DEFAULT_LABELS.degraded),
    maintenance: resolveLabel(
      labels?.maintenance,
      'foundation.state.maintenance.title',
      translate,
      DEFAULT_LABELS.maintenance,
    ),
  };

  const intent = INTENT[state];
  const title = copy[state];
  const bodyText = body ?? (BODY_KEY[state] ? translate(BODY_KEY[state]) : undefined);

  return (
    <div
      ref={wrapper}
      className={`shell-status-banner${className ? ` ${className}` : ''}`}
      data-shell-region="status-banner"
    >
      <Banner intent={intent} dismissible={onDismiss !== undefined}>
        {/* Two blocks, so the title and the body never run into each other. */}
        <div className="shell-status-banner__title">
          <strong>{title}</strong>
        </div>
        {bodyText ? <div className="shell-status-banner__body">{bodyText}</div> : null}
      </Banner>
    </div>
  );
}
