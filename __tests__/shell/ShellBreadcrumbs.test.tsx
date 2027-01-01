import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import * as React from 'react';
import { ShellBreadcrumbs } from '../../src/shell/ShellBreadcrumbs.tsx';

describe('ShellBreadcrumbs — landmark and collapse', () => {
  it('renders a navigation landmark with the crumb trail', () => {
    render(
      <ShellBreadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Invoices', href: '/invoices' },
          { label: '#1234' },
        ]}
      />,
    );
    const nav = screen.getByRole('navigation');
    expect(nav).toBeInTheDocument();
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('#1234')).toBeInTheDocument();
  });

  it('collapses the middle when over maxItems and offers a show-all control', () => {
    const items = Array.from({ length: 8 }, (_, i) => ({ label: `L${i}`, href: `/l${i}` }));
    render(<ShellBreadcrumbs items={items} maxItems={4} />);
    // The reveal affordance is an icon-only button whose accessible name is the show-all
    // label, so it is found by role + name rather than by text content.
    expect(screen.getByRole('button', { name: /show all/i })).toBeInTheDocument();
  });
});
