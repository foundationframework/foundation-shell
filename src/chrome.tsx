'use client';
// Shell chrome of the Ottili Standard (DESIGN_BRIEF §3.3): the topbar's create button, bell with
// unread dot and avatar trigger, and the sidebar's bottom user/company card, brand panel and
// collapse toggle. All are additive slots for the existing Topbar/ShellSidebar props — none of
// them knows what a product is (ch. 53), and every visible string comes from the catalog or the
// caller.
//
// The bell and the avatar are triggers only: the inbox and the account menu are the caller's
// (foundation-notifications owns the inbox model). A trigger that opens a behaviour overlay passes
// `controls` and gets `data-ottili-controls`, like the switchers.

import type { ReactNode } from 'react';

import { Avatar, useUi } from '@ottili/foundation-ui';
import { Icon } from '@ottili/foundation-ui/icons';

interface TriggerProps {
  /** The id of a behaviour overlay this trigger opens (menu, popover, drawer). */
  readonly controls?: string;
  readonly onClick?: () => void;
}

function triggerAttributes(props: TriggerProps, popup: 'menu' | 'dialog'): Record<string, string | undefined> {
  return props.controls === undefined
    ? {}
    : {
        'aria-haspopup': popup,
        'aria-expanded': 'false',
        'aria-controls': props.controls,
        'data-ottili-controls': props.controls,
      };
}

export interface CreateButtonProps extends TriggerProps {
  /** Defaults to the catalog's "Create". */
  readonly label?: string;
}

/** The topbar's labelled create button ("+ Create"); it opens QuickCreate or a create menu. */
export function CreateButton(props: CreateButtonProps): React.ReactElement {
  const { translate } = useUi();
  return (
    <button
      type="button"
      className="ottili-button ottili-button--primary shell-create"
      onClick={props.onClick}
      data-ottili-shortcut="c"
      aria-keyshortcuts="C"
      {...triggerAttributes(props, 'menu')}
    >
      <Icon name="plus" size={18} />
      <span>{props.label ?? translate('foundation.navigation.create')}</span>
    </button>
  );
}

export interface NotificationBellProps extends TriggerProps {
  /** Unread count; 0 hides the dot. Counts above 99 print as "99+". */
  readonly unread: number;
  /** Defaults to the catalog's "Notifications". */
  readonly label?: string;
}

/**
 * The bell with its unread dot. The count is part of the accessible name ("Notifications, 3
 * unread"), never colour alone; the dot carries the number when there is room.
 */
export function NotificationBell(props: NotificationBellProps): React.ReactElement {
  const { translate, localization } = useUi();
  const label = props.label ?? translate('foundation.navigation.notifications');
  const count = Math.max(0, Math.trunc(props.unread));
  const shown = count > 99 ? `${new Intl.NumberFormat(localization?.locale ?? 'en').format(99)}+` : new Intl.NumberFormat(localization?.locale ?? 'en').format(count);
  const name = count === 0 ? label : `${label}, ${translate('foundation.pattern.unread', { count: shown })}`;
  return (
    <button
      type="button"
      className="shell-topbar__icon-action shell-bell"
      aria-label={name}
      data-unread={count > 0 ? 'true' : 'false'}
      onClick={props.onClick}
      {...triggerAttributes(props, 'dialog')}
    >
      <span aria-hidden="true">
        <Icon name="bell" size={20} />
      </span>
      {count > 0 ? (
        <span className="shell-bell__dot" aria-hidden="true">
          {shown}
        </span>
      ) : null}
    </button>
  );
}

export interface AccountButtonProps extends TriggerProps {
  readonly name: string;
  readonly avatar?: string;
}

/** The avatar menu trigger at the end of the topbar. */
export function AccountButton(props: AccountButtonProps): React.ReactElement {
  const { translate } = useUi();
  return (
    <button
      type="button"
      className="shell-account"
      aria-label={`${translate('foundation.pattern.account')}: ${props.name}`}
      onClick={props.onClick}
      {...triggerAttributes(props, 'menu')}
    >
      <Avatar name={props.name} {...(props.avatar === undefined ? {} : { src: props.avatar })} />
      <span className="shell-account__chevron" aria-hidden="true">
        <Icon name="chevron-down" size={16} />
      </span>
    </button>
  );
}

export interface ShellUserCardProps extends TriggerProps {
  readonly name: string;
  /** The current company — the card is the account and company switcher entry. */
  readonly company: string;
  readonly avatar?: string;
  /** Collapsed rail: only the avatar shows; the name stays in the accessible name. */
  readonly collapsed?: boolean;
}

/** The sidebar's bottom card: who is signed in, in which company; opens the account menu. */
export function ShellUserCard(props: ShellUserCardProps): React.ReactElement {
  const { translate } = useUi();
  return (
    <button
      type="button"
      className="shell-user-card"
      data-collapsed={props.collapsed === true ? 'true' : 'false'}
      aria-label={`${translate('foundation.pattern.account')}: ${props.name}, ${props.company}`}
      onClick={props.onClick}
      {...triggerAttributes(props, 'menu')}
    >
      <Avatar name={props.name} {...(props.avatar === undefined ? {} : { src: props.avatar })} />
      <span className="shell-user-card__text" aria-hidden="true">
        <span className="shell-user-card__name">{props.name}</span>
        <span className="shell-user-card__company">{props.company}</span>
      </span>
      <span className="shell-user-card__chevron" aria-hidden="true">
        <Icon name="chevrons-up-down" size={16} />
      </span>
    </button>
  );
}

export interface BrandPanelProps {
  /** The company's own image or illustration; decorative unless `alt` is given. */
  readonly image?: string;
  readonly alt?: string;
  readonly title?: ReactNode;
  readonly children?: ReactNode;
}

/**
 * The optional brand panel in the sidebar: a quiet, contained slot for the company's own look
 * (DESIGN_BRIEF §6 knob "brand panel"). Never a hero, never a carousel.
 */
export function BrandPanel(props: BrandPanelProps): React.ReactElement {
  const { translate } = useUi();
  return (
    <section className="shell-brand-panel" aria-label={translate('foundation.pattern.brand_panel')}>
      {props.image === undefined ? (
        <span className="shell-brand-panel__art" aria-hidden="true" />
      ) : (
        <img className="shell-brand-panel__image" src={props.image} alt={props.alt ?? ''} />
      )}
      {props.title === undefined ? null : <p className="shell-brand-panel__title">{props.title}</p>}
      {props.children === undefined ? null : <div className="shell-brand-panel__body">{props.children}</div>}
    </section>
  );
}

export interface SidebarCollapseButtonProps {
  readonly collapsed: boolean;
  readonly onToggle: () => void;
}

/** Collapses the rail to icons and back; pairs with `useSidebarCollapse`. */
export function SidebarCollapseButton(props: SidebarCollapseButtonProps): React.ReactElement {
  const { translate } = useUi();
  return (
    <button
      type="button"
      className="shell-collapse"
      aria-pressed={props.collapsed ? 'true' : 'false'}
      aria-label={translate(props.collapsed ? 'foundation.navigation.expand' : 'foundation.navigation.collapse')}
      onClick={props.onToggle}
    >
      <Icon name="sidebar" size={18} />
    </button>
  );
}
