import { describe, it, expect } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import * as React from 'react';
import { ShellErrorBoundary, useFrameError } from '../../src/shell/ShellErrorBoundary.tsx';

const Boom = () => {
  throw new Error('boom');
};

describe('ShellErrorBoundary — module isolation', () => {
  it('renders the fallback when the child throws', () => {
    // The retry control exists when the parent can re-mount the frame (onRetry is given).
    render(
      <ShellErrorBoundary frameName="boom" onRetry={() => undefined}>
        <Boom />
      </ShellErrorBoundary>,
    );
    expect(screen.getByText(/could not be loaded/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });

  it('renders the child when nothing throws', () => {
    render(
      <ShellErrorBoundary frameName="ok">
        <p>hello</p>
      </ShellErrorBoundary>,
    );
    expect(screen.getByText('hello')).toBeInTheDocument();
  });

  it('recovers when the caller swaps the frame out from under it', () => {
    // componentDidUpdate compares the frame name: a re-mount (key change) is the caller's
    // stronger signal, and comparing the name is the cheap one. The boundary clears its error
    // when the frame changes, which is what a route change does in production.
    const Boom = () => {
      throw new Error('boom');
    };
    const Hello = () => <p>recovered</p>;
    const { rerender } = render(
      <ShellErrorBoundary frameName="boom">
        <Boom />
      </ShellErrorBoundary>,
    );
    expect(screen.getByText(/could not be loaded/i)).toBeInTheDocument();
    // Swap the frame: the boundary sees a new frameName and clears its error.
    rerender(
      <ShellErrorBoundary frameName="ok">
        <Hello />
      </ShellErrorBoundary>,
    );
    expect(screen.getByText('recovered')).toBeInTheDocument();
  });

  it('useFrameError exposes a catch/reset pair that flips a render', () => {
    let trigger: ((e: Error) => void) | null = null;
    const Probe = () => {
      const frame = useFrameError();
      trigger = frame.catch;
      return frame.error !== null ? <p>errored</p> : <p>clean</p>;
    };
    render(<Probe />);
    expect(screen.getByText('clean')).toBeInTheDocument();
    act(() => trigger!(new Error('x')));
    expect(screen.getByText('errored')).toBeInTheDocument();
  });
});
