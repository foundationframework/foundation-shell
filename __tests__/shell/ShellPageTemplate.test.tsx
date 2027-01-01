import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ShellPageTemplate } from '../../src/shell/ShellPageTemplate.js';

// The real `useUi().translate` returns the catalogue value for the active locale. In the test
// harness the foundation-ui barrel is aliased to the shim, whose `useUi` is the identity
// translator (key -> key), so assertions compare against the i18n key — the same key that
// `de.json` and `en.json` must share (contract §1).
const { translate } = {
  translate: (key: string) => key,
};

vi.mock('@ottili/foundation-ui', () => ({
  useUi: () => ({ translate, locale: 'en' }),
}));

describe('ShellPageTemplate — contract §12.9', () => {
  it('renders exactly one h1 containing title', () => {
    render(<ShellPageTemplate title="Hello" variant="list" />);
    const h1 = screen.getAllByRole('heading', { level: 1 });
    expect(h1).toHaveLength(1);
    expect(h1[0]).toHaveTextContent('Hello');
  });

  it('renders description under the heading when supplied', () => {
    render(<ShellPageTemplate title="T" description="D" variant="list" />);
    expect(screen.getByText('D')).toBeInTheDocument();
  });

  it('renders actions in the actions row when supplied', () => {
    render(
      <ShellPageTemplate
        title="T"
        variant="list"
        actions={<button type="button">Do it</button>}
      />,
    );
    expect(screen.getByRole('button', { name: 'Do it' })).toBeInTheDocument();
  });

  it('renders children in the main region and aside in the aside region', () => {
    render(
      <ShellPageTemplate
        title="T"
        variant="detail"
        children={<p>body</p>}
        aside={<div>inspector</div>}
      />,
    );
    expect(screen.getByText('body')).toBeInTheDocument();
    expect(screen.getByText('inspector')).toBeInTheDocument();
  });

  // The page region is named after the page title (see ShellPageTemplate): one landmark per page,
  // never a second, differently named region inside it. The catalogue fallback applies only when
  // the title is not a plain string.
  it('the page region is labelled by the page title', () => {
    const { container } = render(<ShellPageTemplate title="T" variant="list" />);
    const region = container.querySelector('[data-shell-region="page-list"]');
    expect(region).toHaveAttribute('aria-label', 'T');
  });

  it('aside region has aria-label equal to the translated inspector label', () => {
    const { container } = render(
      <ShellPageTemplate title="T" variant="detail" aside={<div>x</div>} />,
    );
    const aside = container.querySelector(
      '[data-shell-region="page-detail"] .shell-page__aside',
    );
    expect(aside).toHaveAttribute(
      'aria-label',
      translate('foundation.navigation.inspector'),
    );
  });

  it('each variant emits its data-shell-region value', () => {
    const expected: Record<string, string> = {
      list: 'page-list',
      detail: 'page-detail',
      form: 'page-form',
      dashboard: 'page-dashboard',
      settings: 'page-settings',
      blank: 'page-blank',
    };
    for (const [variant, region] of Object.entries(expected)) {
      const { container } = render(
        <ShellPageTemplate
          title="T"
          variant={variant as 'list' | 'detail' | 'form' | 'dashboard' | 'settings' | 'blank'}
        />,
      );
      expect(container.querySelector(`[data-shell-region="${region}"]`)).toBeTruthy();
    }
  });

  it("variant 'blank' renders content with no header chrome", () => {
    const { container } = render(
      <ShellPageTemplate title="T" variant="blank" children={<p>body</p>} />,
    );
    expect(container.querySelector('[data-shell-region="page-blank"]')).toBeTruthy();
    expect(container.querySelector('h1')).not.toBeInTheDocument();
    expect(container.querySelector('.shell-page__header')).not.toBeInTheDocument();
    expect(screen.getByText('body')).toBeInTheDocument();
  });
});
