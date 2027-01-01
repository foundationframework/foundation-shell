'use client';
// @ottili/foundation-shell — subpath "./shell/ShellErrorBoundary"
//
// Module frame loader with error boundaries (PLT-W1-62). A crashing module must not crash the
// whole app: this component isolates a child module render inside its own boundary and falls
// back to a problem document rather than letting one throw propagate to the shell root.
//
// SSR-safe: no window/document at import time, no module-load side effects, named exports only.
// The fallback is rendered through foundation-ui's ErrorState so it shares one vocabulary with
// every other degraded surface (ch. 36). The retry callback re-mounts the frame; this component
// only owns the catch/recover decision, not the observability or policy around it.

import * as React from 'react';
import { type ReactElement, type ReactNode, useCallback, useState } from 'react';
import { ErrorState } from '@ottili/foundation-ui';

export interface ShellErrorBoundaryProps {
  /** The module frame to render, mounted inside the boundary. */
  readonly children: ReactNode;
  /** Human-readable name of the module/frame, used in the fallback heading. */
  readonly frameName: string;
  /** Called when the user clicks retry. The parent re-mounts the frame on success. */
  readonly onRetry?: () => void;
  /** Optional override for the fallback copy (SoT §17.2). */
  readonly labels?: ShellErrorBoundaryLabels;
  readonly className?: string;
}

export interface ShellErrorBoundaryLabels {
  readonly heading: string;
  readonly body: string;
  readonly retry: string;
}

const DEFAULT_LABELS: ShellErrorBoundaryLabels = {
  heading: 'This section could not be loaded',
  body: 'The module failed to render. Try again or switch to another section.',
  retry: 'Try again',
};

interface ErrorBoundaryState {
  readonly error: Error | null;
}

/**
 * A class component is the only React primitive that can catch a render throw. Hooks cannot,
 * and `useErrorBoundary` does not exist, so this is the one place in the shell family that is
 * not a function component. It is deliberately tiny: it catches, it records, it renders the
 * fallback. It does not log (observability is the caller's job) and it does not decide policy.
 */
export class ShellErrorBoundary extends React.Component<
  ShellErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ShellErrorBoundaryProps) {
    super(props);
    this.state = { error: null };
    this.handleRetry = this.handleRetry.bind(this);
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  override componentDidUpdate(
    prevProps: ShellErrorBoundaryProps,
    prevState: ErrorBoundaryState,
  ): void {
    // Recover when the caller swaps the frame out from under us. A re-mount (key change) is
    // the caller's stronger signal; comparing the frame name is the cheap one.
    if (prevState.error !== null && prevProps.frameName !== this.props.frameName) {
      this.setState({ error: null });
    }
  }

  override componentWillUnmount(): void {
    // Drop the setState reference so a late setState after unmount cannot warn.
    this.setState = () => {};
  }

  private handleRetry(): void {
    this.setState({ error: null });
    this.props.onRetry?.();
  }

  override render(): ReactElement {
    if (this.state.error !== null) {
      const copy = { ...DEFAULT_LABELS, ...(this.props.labels ?? {}) };
      return (
        <div
          className="shell-error-boundary"
          data-shell-region="frame-error"
          role="alert"
        >
          <ErrorState title={copy.heading} description={copy.body} />
          {this.props.onRetry ? (
            <div className="shell-error-boundary__actions">
              <button
                type="button"
                className="shell-error-boundary__retry"
                onClick={this.handleRetry}
              >
                {copy.retry}
              </button>
            </div>
          ) : null}
        </div>
      );
    }
    return this.props.children as ReactElement;
  }
}

/** Hook form for callers that do not need a class boundary (pure render isolation). */
export function useFrameError(): {
  readonly error: Error | null;
  readonly reset: () => void;
  readonly catch: (error: Error) => void;
} {
  const [error, setError] = useState<Error | null>(null);
  const reset = useCallback(() => setError(null), []);
  const catchError = useCallback((e: Error) => setError(e), []);
  return { error, reset, catch: catchError };
}
