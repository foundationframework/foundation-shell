import { describe, it, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import * as React from 'react';
import { ShellModuleFrame, lazyModule } from '../../src/shell/ShellModuleFrame.tsx';

const Module = () => <div data-testid="mounted">module</div>;

describe('ShellModuleFrame — code splitting and error isolation', () => {
  it('renders nothing when module is null (route-level code split)', () => {
    const { container } = render(<ShellModuleFrame module={null} frameName="x" />);
    expect(container.firstChild).toBeNull();
  });

  it('renders the Suspense fallback while the chunk resolves', async () => {
    let resolve: (v: { default: typeof Module }) => void;
    const promise = new Promise<{ default: typeof Module }>((r) => { resolve = r; });
    const lazy = lazyModule(() => promise);
    render(<ShellModuleFrame module={lazy} frameName="x" />);
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
    resolve!({ default: Module });
    await waitFor(() => expect(screen.getByTestId('mounted')).toBeInTheDocument());
  });

  it('falls back to the error boundary when the module throws', async () => {
    const Boom = () => {
      throw new Error('boom');
    };
    const lazy = lazyModule(() => Promise.resolve({ default: Boom }));
    render(<ShellModuleFrame module={lazy} frameName="boom" />);
    // The module loads lazily, so the fallback appears after the promise settles.
    expect(await screen.findByText(/could not be loaded/i)).toBeInTheDocument();
  });
});
