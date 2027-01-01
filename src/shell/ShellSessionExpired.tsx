'use client';
// @ottili/foundation-shell — subpath "./shell/ShellSessionExpired"
//
// Session-expired modal (PLT-W1-62). Fires when the gateway emits an `auth.session_expired`
// event or returns 401 on a write: the shell stops the in-flight work, shows a blocking modal
// that names what was lost and offers a single re-auth path. The modal owns the decision to
// block the UI; the auth domain owns the token. Nothing here touches credentials (ch. 34).
//
// SSR-safe: no window/document at import time. Named exports only. No literal UI strings.

import { type ReactElement, useCallback, useEffect, useState } from 'react';
import { Dialog, useUi } from '@ottili/foundation-ui';

import { useShellElementId } from './elementId.js';
import { resolveLabel } from './labels.js';

/** The controls a dialog can hold the focus on, in the order a reader walks them. */
const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface ShellSessionExpiredLabels {
  readonly title: string;
  readonly body: string;
  readonly reauth: string;
  readonly working: string;
}

const DEFAULT_LABELS: ShellSessionExpiredLabels = {
  title: 'Session expired',
  body: 'Your session has expired. Re-authenticate to continue.',
  reauth: 'Re-authenticate',
  working: 'Re-authenticating…',
};

export interface ShellSessionExpiredProps {
  /** True while the auth domain is exchanging the token. */
  readonly busy?: boolean;
  /** Called when the user taps re-auth. The product performs the actual exchange. */
  readonly onReauth: () => void;
  readonly labels?: Partial<ShellSessionExpiredLabels>;
  readonly className?: string;
}

/**
 * A blocking modal. While open it traps focus and dismisses nothing — the only way out is the
 * re-auth path, because the session is gone and every other action would 401.
 */
export function ShellSessionExpired({
  busy = false,
  onReauth,
  labels,
  className,
}: ShellSessionExpiredProps): ReactElement {
  const { translate } = useUi();
  const bodyKey = 'foundation.state.session_expired.body';
  // Two modals on one page would share a constant id, and the second dialog's label would
  // point at the first dialog's title. The id is generated per instance instead.
  const dialogId = useShellElementId('shell-session-expired');
  const copy: Required<ShellSessionExpiredLabels> = {
    title: resolveLabel(labels?.title, 'foundation.state.session_expired.title', translate, DEFAULT_LABELS.title),
    body: resolveLabel(labels?.body, bodyKey, translate, DEFAULT_LABELS.body),
    reauth: resolveLabel(labels?.reauth, 'foundation.action.reconnect', translate, DEFAULT_LABELS.reauth),
    working: resolveLabel(labels?.working, 'foundation.state.loading.title', translate, DEFAULT_LABELS.working),
  };

  // The body must be said once. `Dialog` renders `descriptionKey` itself — as the element
  // `aria-describedby` points at — and puts its children in a body area of its own, so a
  // component that passes the same sentence through both says it twice (the actor reads the
  // sentence, then reads it again). The catalogue copy therefore travels through the
  // description, and a caller that brings its own sentence travels through the body.
  const catalogueBody = labels?.body === undefined;

  // The region marker sits on the wrapper, not on the dialog: `Dialog` renders its own
  // element and takes no extra attributes, so a marker passed to it would be dropped. The
  // wrapper is what the shell's own regions use, and it is what the conformance run reads.
  //
  // The focus enters the dialog when it opens and returns to where it was when the modal
  // goes away. A modal that leaves the focus behind it lets the actor type into a page they
  // can no longer see — and a modal that keeps the focus when it closes leaves the actor
  // with nowhere to go.
  useEffect(() => {
    const dialog = document.getElementById(dialogId);
    if (dialog === null) return undefined;
    const previous = document.activeElement;
    const first = dialog.querySelector<HTMLElement>(FOCUSABLE);
    if (first !== null) {
      first.focus();
    } else {
      // A dialog without a control still has to take the focus, or the actor keeps typing
      // into the page behind it.
      dialog.setAttribute('tabindex', '-1');
      dialog.focus();
    }
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [dialogId]);

  return (
    <div
      className={`shell-session-expired${className ? ` ${className}` : ''}`}
      data-shell-region="session-expired"
    >
      <Dialog
        id={dialogId}
        open
        title={copy.title}
        {...(catalogueBody ? { descriptionKey: bodyKey } : {})}
        actions={
          <button type="button" className="shell-session-expired__reauth" onClick={onReauth} disabled={busy}>
            {busy ? copy.working : copy.reauth}
          </button>
        }
      >
        {catalogueBody ? null : <p>{copy.body}</p>}
      </Dialog>
    </div>
  );
}

/**
 * Hook form: holds the modal's open state.
 *
 * The hook does not listen to the auth domain itself. The gateway's 401 and the
 * `auth.session_expired` event are the product's to subscribe to — the shell does not depend on
 * the gateway's transport — so the product tells the hook that the session is gone through
 * `markExpired` and wires the returned `expired` flag into `ShellSessionExpired`.
 */
export function useSessionExpired(): {
  readonly expired: boolean;
  readonly markExpired: () => void;
  readonly clear: () => void;
} {
  const [expired, setExpired] = useState(false);
  const markExpired = useCallback(() => setExpired(true), []);
  const clear = useCallback(() => setExpired(false), []);
  return { expired, markExpired, clear };
}
