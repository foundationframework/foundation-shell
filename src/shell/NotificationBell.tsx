'use client';
// @ottili/foundation-shell — subpath "./shell/NotificationBell"
//
// Notifications bell (PLT-W1-62). Wraps foundation-notifications' controller model behind a
// behaviour-driven dropdown so the bell's open/close is wired through attach() (roving tab
// index, Escape-to-close, focus restore) rather than React state. The inbox content itself is
// foundation-notifications' job; this component only owns the bell affordance, the unread badge
// and the anchor.
//
// SSR-safe: no window/document at import time. Named exports only. No literal UI strings —
// every label resolves through useUi().translate against the foundation catalogue.

import { type ReactElement, type ReactNode, useCallback, useEffect, useRef } from 'react';
import { Badge, useUi } from '@ottili/foundation-ui';
import { Icon } from '@ottili/foundation-ui/icons';
import { useShellElementId } from './elementId.js';
import { formatUnreadCount } from './format.js';
import { resolveInboxState } from './inboxState.js';
import { resolveLabel } from './labels.js';
import { useOverlayOpen } from './overlayOpen.js';

export interface NotificationBellLabels {
  readonly label: string;
  readonly empty: string;
  readonly loading: string;
  readonly markAllRead: string;
}

const DEFAULT_LABELS: NotificationBellLabels = {
  label: 'Notifications',
  empty: 'No notifications',
  loading: 'Loading notifications',
  markAllRead: 'Mark all read',
};

/**
 * The minimum hit area of the bell, WCAG 2.2 SC 2.5.8 (24 by 24 CSS pixels).
 *
 * The design system's own control height is what every other icon button of the topbar uses,
 * and it is never smaller than the 24 pixels the guideline asks for. The literal is the
 * fallback for a product that has not loaded the design system's stylesheet.
 */
const MIN_TARGET_SIZE = 'var(--ottili-space-control-height, 24px)';

/**
 * The shell's structural view of an inbox snapshot.
 *
 * `@ottili/foundation-notifications` owns the canonical `InboxSnapshot`, but the shell package
 * does not declare that package as a dependency, so the bell cannot import the type without
 * breaking the package's own type check. The bell therefore describes exactly the three facts
 * it reads — the unread count, the item count and the loaded flag — and nothing else. A real
 * notification snapshot satisfies this shape unchanged; the manifest fix is recorded as a
 * cross-job request in `docs/gaps/PLT-W1-62.md`.
 */
export interface ShellInboxSnapshot {
  /** The notifications the product's controller resolved. */
  readonly items: readonly unknown[];
  /** How many of them are unread. */
  readonly unreadCount: number;
  /** True once a first load has completed, so an empty inbox reads as empty and not as loading. */
  readonly loaded?: boolean;
}

export interface NotificationBellProps {
  /** The live inbox snapshot, supplied by the product's controller. */
  readonly snapshot: ShellInboxSnapshot;
  /** Rendered inside the dropdown. */
  readonly children: ReactNode;
  /** Optional id; defaults to a generated one. */
  readonly id?: string;
  readonly labels?: Partial<NotificationBellLabels>;
  readonly onMarkAllRead?: () => void;
  readonly onOpen?: () => void;
  readonly onClose?: () => void;
  readonly className?: string;
}

/**
 * The bell. `aria-expanded` mirrors the DOM's open state, so a screen reader sees what the
 * DOM shows even though the behaviour layer owns the toggle.
 */
export function NotificationBell({
  snapshot,
  children,
  id: idProp,
  labels,
  onMarkAllRead,
  onOpen,
  onClose,
  className,
}: NotificationBellProps): ReactElement {
  const { translate } = useUi();
  const copy: Required<NotificationBellLabels> = {
    label: resolveLabel(labels?.label, 'foundation.feedback.notifications', translate, DEFAULT_LABELS.label),
    empty: resolveLabel(labels?.empty, 'foundation.state.empty.title', translate, DEFAULT_LABELS.empty),
    loading: resolveLabel(labels?.loading, 'foundation.state.loading.title', translate, DEFAULT_LABELS.loading),
    markAllRead: resolveLabel(
      labels?.markAllRead,
      'foundation.feedback.mark_all_read',
      translate,
      DEFAULT_LABELS.markAllRead,
    ),
  };

  // The hook is called on every render, never behind the `??`: a hook that is called only when
  // the product supplied no id changes the order of the hooks between two renders.
  const generatedId = useShellElementId('shell-notifications');
  const id = idProp ?? generatedId;
  const [open, toggleOpen] = useOverlayOpen(id);

  // The product hears about the panel through the state, not through the behaviour layer's
  // event: the state is the DOM's state, so it is right however the panel was opened.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open === wasOpen.current) return;
    wasOpen.current = open;
    if (open) onOpen?.();
    else onClose?.();
  }, [open, onOpen, onClose]);

  const toggle = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      toggleOpen(event.currentTarget);
    },
    [toggleOpen],
  );

  const unread = snapshot.unreadCount;
  // The snapshot says whether the first load has finished. Without it an inbox that is still
  // arriving would read as an inbox that is empty, and an actor would conclude that there is
  // nothing to read — the one conclusion a notification centre must never draw.
  const inboxState = resolveInboxState(snapshot);

  return (
    <div className={`shell-notifications${className ? ` ${className}` : ''}`} data-shell-region="notifications">
      <button
        type="button"
        className="shell-notifications__bell"
        aria-labelledby={unread > 0 ? `${id}-label ${id}-count` : `${id}-label`}
        aria-expanded={open}
        aria-controls={id}
        aria-haspopup="dialog"
        data-ottili-controls={id}
        onClick={toggle}
        style={{ minBlockSize: MIN_TARGET_SIZE, minInlineSize: MIN_TARGET_SIZE }}
      >
        <span className="shell-visually-hidden" id={`${id}-label`}>
          {copy.label}
        </span>
        <span aria-hidden="true">
          <Icon name="bell" size={18} />
        </span>
        {unread > 0 ? (
          <span id={`${id}-count`}>
            <Badge intent="informative">
              {formatUnreadCount(unread)}
            </Badge>
          </span>
        ) : null}
      </button>
      <div
        id={id}
        className="shell-notifications__panel"
        role="dialog"
        aria-label={copy.label}
        data-ottili-layer="dropdown"
        data-ottili-behaviour="menu"
        hidden={!open}
      >
        <div className="shell-notifications__header">
          <span className="shell-notifications__title">{copy.label}</span>
          {inboxState === 'ready' ? (
            <button
              type="button"
              className="shell-notifications__mark-all"
              onClick={onMarkAllRead}
            >
              {copy.markAllRead}
            </button>
          ) : null}
        </div>
        <div className="shell-notifications__body" role="status" aria-live="polite">
          {inboxState === 'loading' ? (
            <p className="shell-notifications__loading">{copy.loading}</p>
          ) : inboxState === 'empty' ? (
            <p className="shell-notifications__empty">{copy.empty}</p>
          ) : (
            children
          )}
        </div>
      </div>
    </div>
  );
}
