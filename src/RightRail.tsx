'use client';
// Blueprint ch. 42/43 — Shell family: the Right Rail (SoT §9 `shell.inspector`/`shell.aiPanel`).
//   Ported from the v1 source P/src/packages/foundation/shell/src/RightRail.tsx.
//
// What changed for v2:
//   - The v1 rail carried its customer-visible defaults as raw English literals in
//     `DEFAULT_RIGHT_RAIL_LABELS`; per ch. 57 they now route through the canonical
//     `@ottili/foundation-design/messages` catalogue via `useUi().translate`, and the
//     `labels` prop still overrides per-surface. The public `DEFAULT_RIGHT_RAIL_LABELS`
//     constant is dropped (it was the ch. 57 violation pattern; see foundation-ui/data.ts).
//   - `RightRailModeId` keeping the open `(string & {})` extension is unchanged.
//
// Chapter 43's Enterprise Pattern 2 (record -> summary -> related tabs -> activity/audit ->
// contextual actions) depends on exactly this surface: a product contributes a `mode` per tab,
// the rail orders Foundation's own modes canonically and appends a product's, and the panels are
// slots the product fills — the rail itself stays generic (ch. 53).
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';

import { useUi } from '@ottili/foundation-ui';

/** The modes Foundation knows about, plus room for product contributions. */
export type RightRailModeId = 'record' | 'ai' | 'activity' | 'comments' | (string & {});

export interface RightRailMode {
  id: RightRailModeId;
  /** Already-translated label. The rail does not translate; the product does. */
  label: string;
  /** Icon glyph or node. Decorative — the label carries the accessible name. */
  icon?: ReactNode;
  /**
   * Rendered when this mode is active. A function rather than a node so an expensive mode (an AI
   * conversation, a long activity feed) is not constructed until the user opens it.
   */
  render: () => ReactNode;
  /** A count or short status shown next to the label, e.g. unread comments. */
  badge?: string | number;
  /** Disabled modes stay visible with a reason, rather than vanishing (SoT §13.2). */
  disabled?: boolean;
  /** Why the mode is disabled. Shown as the tab's title and in the panel body. */
  disabledReason?: string;
}

/** Customer-visible, overridable strings for the rail (ch. 57). */
export interface RightRailLabels {
  region: string;
  modes: string;
  close: string;
  unavailable: string;
  empty: string;
}

const RAIL_LABEL_KEYS = {
  region: 'foundation.navigation.inspector',
  modes: 'foundation.shell.rail.modes',
  unavailable: 'foundation.shell.rail.unavailable',
  empty: 'foundation.shell.rail.empty',
} as const;

export interface RightRailProps {
  modes: readonly RightRailMode[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Controlled active mode. Uncontrolled when omitted. */
  activeMode?: RightRailModeId | undefined;
  onActiveModeChange?: ((mode: RightRailModeId) => void) | undefined;
  /**
   * True on small viewports, where the rail becomes a modal sheet.
   *
   * Passed in rather than measured here: the shell already knows its breakpoint, and a component
   * that reads `window.matchMedia` renders differently on the server than the client.
   */
  asSheet?: boolean;
  labels?: Partial<RightRailLabels>;
  className?: string;
}

/** Foundation's canonical order. A product's own modes keep their contributed order after these. */
const CANONICAL_ORDER: readonly string[] = ['record', 'ai', 'activity', 'comments'];

/** Sort into Foundation's canonical order, keeping product modes after them. Pure — unit-tested (ch.47/58). */
export function orderModes(modes: readonly RightRailMode[]): RightRailMode[] {
  return [...modes].sort((a, b) => {
    const ai = CANONICAL_ORDER.indexOf(a.id);
    const bi = CANONICAL_ORDER.indexOf(b.id);
    if (ai === -1 && bi === -1) return 0;
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function RightRail({
  modes,
  open,
  onOpenChange,
  activeMode,
  onActiveModeChange,
  asSheet = false,
  labels,
  className,
}: RightRailProps): React.ReactElement | null {
  const { translate } = useUi();
  const text: RightRailLabels = {
    region: labels?.region ?? translate(RAIL_LABEL_KEYS.region),
    modes: labels?.modes ?? translate(RAIL_LABEL_KEYS.modes),
    close: labels?.close ?? translate('foundation.action.close'),
    unavailable: labels?.unavailable ?? translate(RAIL_LABEL_KEYS.unavailable),
    empty: labels?.empty ?? translate(RAIL_LABEL_KEYS.empty),
  };
  const baseId = useId();
  const ordered = useMemo(() => orderModes(modes), [modes]);

  const firstEnabled = ordered.find((mode) => !mode.disabled)?.id ?? ordered[0]?.id;
  const [uncontrolledMode, setUncontrolledMode] = useState<RightRailModeId | undefined>(firstEnabled);
  const current = activeMode ?? uncontrolledMode;

  // A mode can disappear while it is active — a capability degrades, a product unmounts a
  // contribution. Falling back keeps the rail on something real.
  const resolved = ordered.some((mode) => mode.id === current) ? current : firstEnabled;

  const [visited, setVisited] = useState<ReadonlySet<RightRailModeId>>(() =>
    resolved ? new Set([resolved]) : new Set(),
  );
  useEffect(() => {
    if (!open || !resolved) return;
    setVisited((previous) => (previous.has(resolved) ? previous : new Set([...previous, resolved])));
  }, [open, resolved]);

  const selectMode = useCallback(
    (id: RightRailModeId) => {
      if (activeMode === undefined) setUncontrolledMode(id);
      onActiveModeChange?.(id);
    },
    [activeMode, onActiveModeChange],
  );

  const railRef = useRef<HTMLElement | null>(null);
  const tablistRef = useRef<HTMLDivElement | null>(null);
  const returnFocusRef = useRef<Element | null>(null);

  // --- sheet-only modal behaviour -------------------------------------------------------
  useEffect(() => {
    if (!open || !asSheet) return;
    returnFocusRef.current = document.activeElement;
    railRef.current?.focus();
    return () => {
      const target = returnFocusRef.current;
      if (target instanceof HTMLElement && document.contains(target)) target.focus();
    };
  }, [open, asSheet]);

  useEffect(() => {
    if (!open || !asSheet) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onOpenChange(false);
        return;
      }
      if (event.key !== 'Tab') return;

      const rail = railRef.current;
      if (!rail) return;
      const focusable = Array.from(rail.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (element) => element.offsetParent !== null || element === document.activeElement,
      );
      if (focusable.length === 0) {
        event.preventDefault();
        rail.focus();
        return;
      }
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && (document.activeElement === first || document.activeElement === rail)) {
        event.preventDefault();
        last.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [open, asSheet, onOpenChange]);

  // --- tablist keyboard navigation (both presentations) ---------------------------------
  const onTablistKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      const enabled = ordered.filter((mode) => !mode.disabled);
      if (enabled.length === 0) return;
      const index = enabled.findIndex((mode) => mode.id === resolved);

      let next: number | null = null;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % enabled.length;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp')
        next = (index - 1 + enabled.length) % enabled.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = enabled.length - 1;
      if (next === null) return;

      event.preventDefault();
      const target = enabled[next]!;
      selectMode(target.id);
      tablistRef.current?.querySelector<HTMLElement>(`[data-rail-tab="${target.id}"]`)?.focus();
    },
    [ordered, resolved, selectMode],
  );

  if (!open || ordered.length === 0) return null;

  const activeModeObject = ordered.find((mode) => mode.id === resolved);

  return (
    <aside
      ref={railRef}
      className={['shell-rail', className ?? ''].filter(Boolean).join(' ')}
      data-presentation={asSheet ? 'sheet' : 'rail'}
      data-mode={resolved}
      role={asSheet ? 'dialog' : 'complementary'}
      aria-modal={asSheet ? true : undefined}
      aria-label={text.region}
      tabIndex={asSheet ? -1 : undefined}
    >
      <div className="shell-rail__header">
        <div
          ref={tablistRef}
          className="shell-rail__modes"
          role="tablist"
          aria-label={text.modes}
          aria-orientation="horizontal"
          onKeyDown={onTablistKeyDown}
        >
          {ordered.map((mode) => {
            const selected = mode.id === resolved;
            return (
              <button
                key={mode.id}
                type="button"
                role="tab"
                data-rail-tab={mode.id}
                id={`${baseId}-tab-${mode.id}`}
                className="shell-rail__mode"
                aria-selected={selected}
                aria-controls={`${baseId}-panel-${mode.id}`}
                tabIndex={selected ? 0 : -1}
                disabled={mode.disabled}
                title={mode.disabled ? (mode.disabledReason ?? text.unavailable) : undefined}
                onClick={() => selectMode(mode.id)}
              >
                {mode.icon ? (
                  <span className="shell-rail__mode-icon" aria-hidden="true">
                    {mode.icon}
                  </span>
                ) : null}
                <span className="shell-rail__mode-label">{mode.label}</span>
                {mode.badge !== undefined && mode.badge !== 0 ? (
                  <span className="shell-rail__mode-badge">{mode.badge}</span>
                ) : null}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="shell-rail__close"
          aria-label={text.close}
          onClick={() => onOpenChange(false)}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>

      {ordered.map((mode) => {
        const selected = mode.id === resolved;
        if (!selected && !visited.has(mode.id)) return null;
        return (
          <div
            key={mode.id}
            id={`${baseId}-panel-${mode.id}`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-${mode.id}`}
            className="shell-rail__panel"
            hidden={!selected}
            tabIndex={selected ? 0 : -1}
          >
            {mode.disabled ? (
              <p className="shell-rail__unavailable" role="status">
                {mode.disabledReason ?? text.unavailable}
              </p>
            ) : (
              mode.render()
            )}
          </div>
        );
      })}

      {!activeModeObject ? (
        <p className="shell-rail__unavailable" role="status">
          {text.empty}
        </p>
      ) : null}
    </aside>
  );
}

export interface UseRightRailResult {
  open: boolean;
  activeMode: RightRailModeId | undefined;
  /** Opens the rail on a specific mode, which is what a "Show activity" action wants. */
  openMode: (mode: RightRailModeId) => void;
  close: () => void;
  toggle: () => void;
  setActiveMode: (mode: RightRailModeId) => void;
}

/**
 * Rail state, so a product does not hand-roll the "open on this mode" behaviour.
 *
 * One open flag and one active mode is the whole point: the previous `inspectorOpen` +
 * `aiPanelOpen` pair could both be true, and then the layout decided which one the user saw.
 */
export function useRightRail(initialMode?: RightRailModeId): UseRightRailResult {
  const [open, setOpen] = useState(false);
  const [activeMode, setActiveMode] = useState<RightRailModeId | undefined>(initialMode);

  const openMode = useCallback((mode: RightRailModeId) => {
    setActiveMode(mode);
    setOpen(true);
  }, []);

  return {
    open,
    activeMode,
    openMode,
    close: useCallback(() => setOpen(false), []),
    toggle: useCallback(() => setOpen((previous) => !previous), []),
    setActiveMode,
  };
}
