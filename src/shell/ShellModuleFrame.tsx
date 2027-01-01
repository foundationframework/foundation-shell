'use client';
// @ottili/foundation-shell — subpath "./shell/ShellModuleFrame"
//
// Module frame loader with error boundaries and route-level code splitting (PLT-W1-62).
//
// The frame is the boundary between the shell and a product module. It owns three things the
// shell must not own: whether the module is mounted at all (route-level code splitting), how it
// degrades when it throws (the error boundary), and how it announces state to a live region
// (loading → mounted → failed). The module itself decides what it renders; the frame decides
// what happens around it. That split is what keeps one crashing module from taking the app down.
//
// SSR-safe: React.lazy + Suspense are SSR-safe by construction, and this module imports no
// browser API at module scope. Named exports only.

import * as React from 'react';
import { type ReactElement, type ReactNode, Suspense, useMemo } from 'react';
import { Spinner, useUi } from '@ottili/foundation-ui';
import { ShellErrorBoundary } from './ShellErrorBoundary.js';
import { resolveLabel } from './labels.js';

export interface ModuleFrameLabels {
  readonly loading: string;
  readonly loadingRegionLabel: string;
  readonly frameLabel: string;
}

const DEFAULT_LABELS: ModuleFrameLabels = {
  loading: 'Loading module',
  loadingRegionLabel: 'Module loading',
  frameLabel: 'Module frame',
};

export interface ShellModuleFrameProps {
  /** A lazily-loaded module component. `null` means "not mounted on this route" — the frame
   *  renders nothing, which is how route-level code splitting stays honest. */
  readonly module: React.LazyExoticComponent<React.ComponentType<unknown>> | null;
  /** Passed through to the module's component. */
  readonly moduleProps?: Record<string, unknown>;
  readonly frameName: string;
  /** Human-readable label for the region landmark (SoT §14). */
  readonly labels?: Partial<ModuleFrameLabels>;
  /** Fallback rendered while the module's chunk is downloading. */
  readonly fallback?: ReactNode;
  readonly onRetry?: () => void;
  readonly className?: string;
  readonly children?: ReactNode;
}

/**
 * Frame loader. When `module` is `null` the frame renders nothing — that is the code-split
 * contract: a route that has not loaded its module shows no frame chrome at all.
 */
export function ShellModuleFrame({
  module,
  moduleProps = {},
  frameName,
  labels,
  fallback,
  onRetry,
  className,
  children,
}: ShellModuleFrameProps): ReactElement | null {
  const { translate } = useUi();
  const copy: Required<ModuleFrameLabels> = {
    loading: resolveLabel(labels?.loading, 'foundation.state.loading.title', translate, DEFAULT_LABELS.loading),
    loadingRegionLabel: resolveLabel(
      labels?.loadingRegionLabel,
      'foundation.state.loading.title',
      translate,
      DEFAULT_LABELS.loadingRegionLabel,
    ),
    frameLabel: resolveLabel(labels?.frameLabel, 'foundation.navigation.frame', translate, DEFAULT_LABELS.frameLabel),
  };

  const content = useMemo(() => {
    if (module === null) return null;
    const ModuleComponent = module;
    return (
      <ShellErrorBoundary frameName={frameName} {...(onRetry ? { onRetry } : {})}>
        <ModuleComponent {...moduleProps} />
      </ShellErrorBoundary>
    );
  }, [module, moduleProps, frameName, onRetry]);

  if (content === null) return null;

  const spinner = fallback ?? (
    <Spinner labelKey={copy.loading} className="shell-module-frame__spinner" />
  );

  return (
    <section
      className={`shell-module-frame${className ? ` ${className}` : ''}`}
      aria-label={copy.frameLabel}
      data-shell-region="frame"
    >
      <Suspense
        fallback={
          <div
            className="shell-module-frame__loading"
            role="status"
            aria-live="polite"
            aria-label={copy.loadingRegionLabel}
          >
            {spinner}
          </div>
        }
      >
        {content}
      </Suspense>
      {children}
    </section>
  );
}

/**
 * Build a lazy module reference from a dynamic import. Exported so a route module can express
 * its split as one call rather than inlining React.lazy at every route.
 */
export function lazyModule<T extends React.ComponentType<unknown>>(
  importer: () => Promise<{ default: T }>,
): React.LazyExoticComponent<T> {
  return React.lazy(importer);
}


/** Re-export of React's lazy so route modules import it from one place. */
export { lazy } from 'react';
