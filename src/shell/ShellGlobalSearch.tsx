'use client';
// @ottili/foundation-shell — subpath "./shell/ShellGlobalSearch"
//
// Global search entry (PLT-W1-62). A single keystroke surface (⌘K / Ctrl+K) that opens a
// command palette. The palette itself is foundation-command's surface; this component only
// owns the trigger, the open/close contract and the ⌘K chord registration — never the ranking
// or the results (ch. 53, ADR-0026: the console is a surface, not an authority).
//
// The chord is registered through the keyboard-shortcut framework in this package
// (`ShellShortcutProvider`) so it is discoverable in the help dialog, survives focus loss and is
// disabled while a modal overlay has focus. SSR-safe: no window/document at import time.

import { type ReactElement, type ReactNode, useCallback, useMemo } from 'react';
import { useUi } from '@ottili/foundation-ui';

import { resolveLabel } from './labels.js';
import { ariaKeyShortcuts, formatChord, isMacUserAgent } from './shortcutChord.js';

export interface ShellGlobalSearchLabels {
  readonly open: string;
  readonly chordHint: string;
}

// The chord hint has no default: it is the chord the component declares, written for the
// platform the actor is on, so it is computed rather than stored.
const DEFAULT_LABELS: Pick<ShellGlobalSearchLabels, 'open'> = {
  open: 'Open command palette',
};

/**
 * The platform the chord hint is written for.
 *
 * The hint is the key the actor has to press, so it has to be the key of the machine in front
 * of them: ⌘ on a Mac, Ctrl everywhere else. The user agent is read while the component
 * renders — never at import time — and the server, which has no user agent, renders the
 * "other" spelling, which is the safe default for a machine nobody has described yet.
 */
function detectPlatform(): 'mac' | 'other' {
  if (typeof navigator === 'undefined') return 'other';
  return isMacUserAgent(navigator.userAgent) ? 'mac' : 'other';
}

export interface ShellGlobalSearchProps {
  /** Called when the user opens the palette (chord or click). */
  readonly onOpen: () => void;
  /** Rendered inside the topbar field on desktop. */
  readonly children?: ReactNode;
  readonly labels?: Partial<ShellGlobalSearchLabels>;
  readonly className?: string;
  readonly chord?: string;
}

/**
 * The search trigger. Renders as a button on narrow viewports and as a field on wide ones;
// the caller decides which via the `children` slot. The chord is registered by the parent's
// `ShellShortcutProvider` — this component only declares the chord it wants bound.
 */
export function ShellGlobalSearch({
  onOpen,
  children,
  labels,
  className,
  chord = 'mod+k',
}: ShellGlobalSearchProps): ReactElement {
  const { translate } = useUi();
  const platform = useMemo(detectPlatform, []);
  const copy: Required<ShellGlobalSearchLabels> = {
    // The name has to say what the button does. "Open menu" is the name of a menu trigger, and
    // a screen-reader user who hears it on the search button cannot tell what opens.
    open: resolveLabel(labels?.open, 'foundation.navigation.search', translate, DEFAULT_LABELS.open),
    // The hint is the chord this component declares, written for the platform the actor is on.
    // The catalogue's glyph is a fixed "⌘K", which is wrong on every machine that has no ⌘.
    chordHint: labels?.chordHint ?? formatChord(chord, platform),
  };

  const onClick = useCallback(() => onOpen(), [onOpen]);

  if (children) {
    return (
      <div className={`shell-global-search${className ? ` ${className}` : ''}`} data-shell-region="search">
        {children}
      </div>
    );
  }

  return (
    <button
      type="button"
      className={`shell-global-search${className ? ` ${className}` : ''}`}
      data-shell-region="search"
      aria-label={copy.open}
      aria-keyshortcuts={ariaKeyShortcuts(chord)}
      title={copy.open}
      onClick={onClick}
    >
      <span aria-hidden="true">🔍</span>
      <span className="shell-global-search__chord">{copy.chordHint}</span>
    </button>
  );
}
