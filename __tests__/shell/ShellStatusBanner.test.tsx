import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import * as React from 'react';
import { ShellStatusBanner } from '../../src/shell/ShellStatusBanner.tsx';

describe('ShellStatusBanner — degradation states', () => {
  it('renders nothing when online', () => {
    const { container } = render(<ShellStatusBanner state="online" />);
    expect(container.firstChild).toBeNull();
  });

  it('renders the offline banner', () => {
    render(<ShellStatusBanner state="offline" />);
    expect(screen.getByText(/you are offline/i)).toBeInTheDocument();
  });

  it('renders the degraded banner', () => {
    render(<ShellStatusBanner state="degraded" />);
    expect(screen.getByText(/reduced service/i)).toBeInTheDocument();
  });

  it('renders the maintenance banner', () => {
    render(<ShellStatusBanner state="maintenance" />);
    expect(screen.getByText(/maintenance in progress/i)).toBeInTheDocument();
  });
});
