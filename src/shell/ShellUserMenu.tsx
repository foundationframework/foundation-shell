'use client';
// @ottili/foundation-shell — subpath "./shell/ShellUserMenu"
//
// Account menu (PLT-W1-62). The topbar's right-most slot. Wraps foundation-ui's `Menu` behind a
// behaviour-driven dropdown so open/close is wired through attach() (roving tab index,
// Escape-to-close, focus restore) rather than React state. The menu itself is a pure slot:
// the product supplies the actor's identity and the rows; this component only owns the
// trigger (avatar + accessible name), the anchor and the open/close contract (ch. 53).
//
// SSR-safe: no window/document at import time. Named exports only. No literal UI strings —
// every label resolves through useUi().translate against the foundation catalogue.

import { type ReactElement, type ReactNode, useCallback, useEffect, useRef } from 'react';
import { Avatar, useUi } from '@ottili/foundation-ui';

import { useShellElementId } from './elementId.js';
import { resolveLabel } from './labels.js';
import { useOverlayOpen } from './overlayOpen.js';

export interface ShellUserMenuLabels {
  readonly label: string;
  readonly signedInAs: string;
}

const DEFAULT_LABELS: ShellUserMenuLabels = {
  label: 'Account menu',
  signedInAs: 'Signed in as',
};

export interface ShellUserMenuProps {
  /** The actor's display name and avatar source. */
  readonly actor: { readonly name: string; readonly avatarSrc?: string };
  /** Menu rows. */
  readonly children: ReactNode;
  /** Optional id; defaults to a generated one. */
  readonly id?: string;
  readonly labels?: Partial<ShellUserMenuLabels>;
  readonly onOpen?: () => void;
  readonly onClose?: () => void;
  readonly className?: string;
}

/**
 * The account menu. `aria-expanded` mirrors the DOM's open state, so a screen reader sees what
 * the DOM shows even though the behaviour layer owns the toggle. The trigger is an `Avatar` +
 * accessible name; the panel is a `data-ottili-layer` dropdown.
 */
export function ShellUserMenu({
  actor,
  children,
  id: idProp,
  labels,
  onOpen,
  onClose,
  className,
}: ShellUserMenuProps): ReactElement {
  const { translate } = useUi();
  const copy: Required<ShellUserMenuLabels> = {
    label: resolveLabel(labels?.label, 'foundation.navigation.account_menu', translate, DEFAULT_LABELS.label),
    signedInAs: resolveLabel(
      labels?.signedInAs,
      'foundation.navigation.signed_in_as',
      translate,
      DEFAULT_LABELS.signedInAs,
    ),
  };

  const generatedId = useShellElementId('shell-user-menu');
  const id = idProp ?? generatedId;
  const [open, toggleOpen] = useOverlayOpen(id);

  // The product hears about the menu through the state, not through the behaviour layer's
  // event: the state is the DOM's state, so it is right however the menu was opened.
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

  return (
    <div className={`shell-user-menu${className ? ` ${className}` : ''}`} data-shell-region="account">
      <button
        type="button"
        className="shell-user-menu__trigger"
        aria-label={copy.label}
        aria-expanded={open}
        aria-controls={id}
        aria-haspopup="menu"
        data-ottili-controls={id}
        onClick={toggle}
      >
        <Avatar name={actor.name} />
        <span className="shell-user-menu__name">{actor.name}</span>
      </button>
      <div
        id={id}
        className="shell-user-menu__panel"
        role="menu"
        aria-label={copy.label}
        data-ottili-layer="dropdown"
        data-ottili-behaviour="menu"
        hidden={!open}
      >
        <div className="shell-user-menu__actor">
          <Avatar name={actor.name} />
          <span className="shell-user-menu__actor-name">{actor.name}</span>
          <span className="shell-user-menu__actor-sub">{copy.signedInAs}</span>
        </div>
        {children}
      </div>
    </div>
  );
}
