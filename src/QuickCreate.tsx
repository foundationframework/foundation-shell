'use client';
// Blueprint ch. 42 — Shell family: Quick Create (SoT §15.3, §19.6). Ported from the v1 source
//   P/src/packages/foundation/shell/src/QuickCreate.tsx, with the search wiring changed:
//
//   v1 filtered its entry list with a hand-rolled `.includes()` match. Per TASK-0008 the search
//   is not reimplemented here: it reuses this repo's already-ported `@ottili/foundation-command`
//   `scoreText`/`isSubsequence`/`typoBudget` ranking, so a QuickCreate search behaves like the
//   command palette it plugs into. The trigger closes the same way v1's dropdown did; the panel
//   is a Foundation-owned surface with a labelled search field the product's entries fill.
//
// Every entry carries a resolved FeatureState, so an actor without permission sees the entry and
// the reason rather than a menu that silently differs between users (§5 rule 8). The rail stays
// domain-free: it takes translated labels; it does not translate or fetch (ch. 53).
import { useId, useMemo, useRef, useState, type ReactNode } from 'react';

import type { FeatureState } from '@ottili/foundation-contracts/renderer';
import { scoreText, isSubsequence } from '@ottili/foundation-core/commands';
import { useUi } from '@ottili/foundation-ui';

export interface QuickCreateEntry {
  id: string;
  label: string;
  description?: string;
  icon?: ReactNode;
  shortcut?: string;
  href?: string;
  onSelect?: () => void;
  state?: FeatureState;
  /** Groups entries under a heading — usually the owning product. */
  group?: string;
}

export interface QuickCreateLabels {
  /** Accessible name of the trigger button (the "＋"). */
  trigger: string;
  /** Accessible name of the search field. */
  search: string;
  /** Placeholder text in the search field. */
  searchPlaceholder: string;
  /** Shown when a search finds nothing. */
  noResults: string;
  /** Shown when no entries were contributed at all. */
  empty: string;
  /** Shown when a blocked entry has no reason of its own. */
  unavailable: string;
}

const LABEL_KEYS: Record<keyof Pick<QuickCreateLabels, 'trigger' | 'search' | 'searchPlaceholder' | 'noResults' | 'empty' | 'unavailable'>, string> = {
  trigger: 'foundation.navigation.create',
  search: 'foundation.navigation.quick_create.search',
  searchPlaceholder: 'foundation.navigation.quick_create.placeholder',
  noResults: 'foundation.navigation.quick_create.no_results',
  empty: 'foundation.navigation.quick_create.empty',
  unavailable: 'foundation.navigation.quick_create.unavailable',
};

export interface QuickCreateProps {
  entries: readonly QuickCreateEntry[];
  labels?: Partial<QuickCreateLabels>;
  className?: string;
}

/**
 * The QuickCreate trigger + panel. Opening reveals a search field and the product's entries;
 * typing filters them through foundation-command's ranking (`scoreText`) rather than a
 * reimplemented substring match.
 */
export function QuickCreate({ entries, labels, className }: QuickCreateProps): React.ReactElement {
  const { translate } = useUi();
  const text: QuickCreateLabels = {
    trigger: labels?.trigger ?? translate(LABEL_KEYS.trigger),
    search: labels?.search ?? translate(LABEL_KEYS.search),
    searchPlaceholder: labels?.searchPlaceholder ?? translate(LABEL_KEYS.searchPlaceholder),
    noResults: labels?.noResults ?? translate(LABEL_KEYS.noResults),
    empty: labels?.empty ?? translate(LABEL_KEYS.empty),
    unavailable: labels?.unavailable ?? translate(LABEL_KEYS.unavailable),
  };

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelId = useId();

  const openPanel = (): void => {
    setOpen(true);
    setQuery('');
    // Focus the search field on open, after the panel is in the document.
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  /**
   * Close the panel and return focus to the trigger that opened it (ch. 55's focus-restore rule).
   * The panel is unmounted on the next render, so the ref lookup happens against the trigger.
   */
  const closePanel = (): void => {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  // --- filter through foundation-command, not a hand-rolled match -------------------------
  const trimmed = query.trim();
  const visible = useMemo(() => {
    if (trimmed.length === 0) return entries;
    return entries.filter((entry) => {
      const haystack = `${entry.label} ${entry.description ?? ''} ${entry.group ?? ''}`.toLowerCase();
      const needle = trimmed.toLowerCase();
      return isSubsequence(needle, haystack) && scoreText(haystack, needle) > 0;
    });
  }, [entries, trimmed]);

  // Grouped in first-seen order so a product's entries stay together without a sort key.
  const grouped = useMemo(() => {
    const order: string[] = [];
    for (const entry of visible) {
      const group = entry.group ?? '';
      if (!order.includes(group)) order.push(group);
    }
    return order.map((group) => ({ group, entries: visible.filter((entry) => (entry.group ?? '') === group) }));
  }, [visible]);

  const blockedReason = (entry: QuickCreateEntry): string | null => {
    if (!entry.state) return null;
    switch (entry.state.state) {
      case 'ready':
      case 'loading':
        return null;
      case 'permission_denied':
        return entry.state.reason_key;
      case 'entitlement_locked':
        return entry.state.capability_id;
      case 'read_only':
        return entry.state.reason_key;
      case 'offline':
      case 'maintenance':
      case 'degraded':
      case 'rate_limited':
      case 'approval_pending':
      case 'failed':
      default:
        return text.unavailable;
    }
  };

  const resultStatus =
    visible.length === 0 ? (trimmed.length > 0 ? text.noResults : text.empty) : `${visible.length}`;

  return (
    <div className={['shell-quick-create', className ?? ''].filter(Boolean).join(' ')} data-open={open}>
      <button
        ref={triggerRef}
        type="button"
        className="shell-quick-create__trigger"
        aria-label={text.trigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={openPanel}
      >
        <span aria-hidden="true">＋</span>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={text.trigger}
          className="shell-quick-create__panel"
          id={panelId}
        >
          <div className="shell-quick-create__search">
            <label htmlFor={`${panelId}-input`}>{text.search}</label>
            <input
              ref={inputRef}
              id={`${panelId}-input`}
              type="text"
              value={query}
              placeholder={text.searchPlaceholder}
              onChange={(event) => setQuery(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') closePanel();
              }}
            />
          </div>

          <div
            className="shell-quick-create__list"
            role="list"
            aria-label={text.search}
            aria-live="polite"
            aria-atomic="false"
          >
            {visible.length === 0 ? (
              <p className="shell-quick-create__state" role="status">
                {resultStatus}
              </p>
            ) : (
              grouped.map(({ group, entries: groupEntries }) => (
                <div key={group || '__root'} className="shell-quick-create__group">
                  {group !== '' ? <h3 className="shell-quick-create__group-title">{group}</h3> : null}
                  {groupEntries.map((entry) => {
                    const blocked = blockedReason(entry);
                    return (
                      <a
                        key={entry.id}
                        role="listitem"
                        className="shell-quick-create__entry"
                        data-blocked={blocked !== null}
                        href={entry.href && !blocked ? entry.href : undefined}
                        aria-disabled={blocked !== null || undefined}
                        title={blocked ?? undefined}
                        onClick={(event) => {
                          if (blocked) {
                            event.preventDefault();
                            return;
                          }
                          entry.onSelect?.();
                          closePanel();
                        }}
                      >
                        {entry.icon ? (
                          <span className="shell-quick-create__entry-icon" aria-hidden="true">
                            {entry.icon}
                          </span>
                        ) : null}
                        <span className="shell-quick-create__entry-row">
                          <span className="shell-quick-create__entry-label">{entry.label}</span>
                          {entry.description ? (
                            <span className="shell-quick-create__entry-hint">{entry.description}</span>
                          ) : null}
                          {blocked ? (
                            <span className="shell-quick-create__entry-blocked">{blocked}</span>
                          ) : null}
                        </span>
                        {entry.shortcut ? <kbd className="shell-quick-create__shortcut">{entry.shortcut}</kbd> : null}
                      </a>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
