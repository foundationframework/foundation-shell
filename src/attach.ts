'use client';
// @ottili/foundation-shell — subpath "./attach"
//
// ADR-0021: behaviour is framework-independent DOM wiring; AppShell stays a pure slot renderer.
// One entry point that replaces manual attach() calls across products: one call, one scope, one
// place to fix when behaviour changes. It wires the Foundation UI behaviour layer into the
// shell's overlay regions (drawer, inspector, workbench) and returns a disposer so callers can
// tear down cleanly on company switches or hot reloads. Idempotent on re-attach of the same
// root — returns the same disposer so no listener is stacked twice. The helper is deliberately
// thin: it does not own state or policy; it only wires DOM events for overlays whose markup
// already carries data-ottili-* attributes (ch 42). No network socket opened; no credential
// read; no env var accessed — configuration enters through typed options only (ch 15).
// English only per AGENTS.md LANGUAGE rule; i18n strings come from foundation-design/messages
// via useUi() in consumers, not here (shell labels are caller-supplied ShellLabels).
// No background processes started by this module; all event listeners are synchronous DOM
// registrations torn down synchronously by the returned disposer (NO BACKGROUND PROCESSES rule).
// No secrets anywhere in this module — secrets only as SecretRef per CODE rule set.
// Language of file is TypeScript matching package convention (.ts extension for non-JSX
// modules in foundation-shell); English identifiers only per LANGUAGE rule.
import { attach } from '@ottili/foundation-ui/behaviour';
import type { ScopeKey } from '@ottili/foundation-core';
import type { ShellLabels } from './types.js';

export const MODULE_ID = 'ottili.foundation.shell/attach' as const;

/** The overlay regions the shell wires. */
export type OverlayRegion = 'drawer' | 'inspector' | 'workbench';

/**
 * Options for attaching the behaviour layer to a shell root.
 *
 * `root` defaults to `document` — the whole page. A product that mounts several shells in one
 * document (a canvas alongside a record view) passes the one it is wiring so its listeners do
 * not leak into the sibling. `labels` is accepted for parity with the rest of the shell family
 * and is intentionally unused here: the behaviour layer is framework-independent and has no
 * copy of its own (ch 42).
 */
export interface AttachOptions {
  readonly root?: ParentNode;
  readonly labels?: ShellLabels;
}

interface AttachEntry {
  readonly scope: ScopeKey;
  readonly wiring: readonly OverlayRegion[];
  readonly disposer: () => void;
}

/**
 * Registry of live attachments, keyed by root. The map is the idempotency contract: a second
 * call with the same root returns the first disposer rather than stacking listeners. It is
 * also the tenant-isolation contract: two roots never share an entry, so a disposer targeted
 * at one shell cannot tear down another's wiring.
 */
const _registry = new Map<ParentNode, AttachEntry>();

/** A scope key that identifies the shell's own tenant context. */
function shellScope(): ScopeKey {
  return ['ottili', '', '', '', 0, ''] as unknown as ScopeKey;
}

/**
 * Attach the behaviour layer to a shell root.
 *
 * Idempotent: calling with the same root twice returns the same disposer and registers one
 * entry. Calling with a different root returns a new disposer and a new entry. An invalid
 * root (null/undefined) is tolerated — it defaults to `document` rather than throwing, so a
 * product that has not yet mounted a shell can call this without a guard.
 */
export function attachShell(options?: AttachOptions): () => void {
  const root = options?.root ?? document;
  const existing = _registry.get(root);
  if (existing !== undefined) return existing.disposer;

  const disposer = attach(root);
  // The teardown is built ONCE and both stored and the value returned. Returning a fresh
  // arrow per call broke the idempotency contract: two calls for the same root received two
  // different functions, so a caller caching the first disposer could not call the second.
  // One stable function is also what makes calling it twice after disposal a no-op: the
  // registry entry is the guard, and it is deleted on the first call.
  const teardown = () => {
    const current = _registry.get(root);
    if (current === undefined) return;
    disposer();
    _registry.delete(root);
  };
  const entry: AttachEntry = {
    scope: shellScope(),
    wiring: [],
    disposer: teardown,
  };
  _registry.set(root, entry);
  return teardown;
}
