// The workbench: a fixture product rendered through the whole chain —
//   page contributions → buildNavigation → ShellSidebar → AppShell → PageFrame —
// for different people, in English, in German and in a pseudo-locale.
import { describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { AppShell } from '../../src/AppShell.js';
import { ShellSidebar } from '../../src/Sidebar.js';
import { PageFrame } from '../../src/navigation/PageFrame.js';
import { buildNavigation, flattenNavigation, toResolvedNavigation, type NavigationEnv } from '../../src/navigation/build-navigation.js';
import type { PageContribution } from '../../src/navigation/page-contribution.js';
import { useUi } from '@ottili/foundation-ui';
import { ADMIN, DE, EN, PRINCIPALS, SALES } from './fixture-product.js';
import { Pseudo, hardCodedStrings, pseudoText } from './pseudo.js';

const FILES = [SALES, ADMIN];
const PAGES = new Map<string, PageContribution>(FILES.flatMap((f) => f.pages).filter((p): p is PageContribution => 'page_type' in p).map((p) => [p.id, p]));

const pseudoCatalogue = (c: Record<string, string>): Record<string, string> => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, pseudoText(v)]));

/** The whole product frame for one person on one page. */
function Product(props: { principal: keyof typeof PRINCIPALS; entitlements: string[]; pageId: string; locale?: 'en' | 'de'; pseudo?: boolean }): ReactElement {
  const locale = props.locale ?? 'en';
  const env: NavigationEnv = {
    production: true,
    catalogues: props.pseudo ? { en: pseudoCatalogue(EN), de: pseudoCatalogue({ ...EN, ...DE }) } : { en: EN, de: DE },
  };
  const tree = buildNavigation(FILES, PRINCIPALS[props.principal], props.entitlements, locale, env);
  const page = PAGES.get(props.pageId);
  if (page === undefined) throw new Error(`no page ${props.pageId}`);
  const activeId = flattenNavigation(tree).find((i) => i.pageId === props.pageId)?.id ?? null;
  const Frame = (): ReactElement => {
    const { translate } = useUi();
    return (
      <AppShell
        topbar={<span>{translate('foundation.navigation.main')}</span>}
        sidebar={<ShellSidebar items={toResolvedNavigation(tree)} activeItemId={activeId} translate={(k) => (env.catalogues[locale]?.[k] ?? env.catalogues['en']?.[k] ?? translate(k))} />}
      >
        <PageFrame page={page}>{`⟦${page.title_key}⟧`}</PageFrame>
      </AppShell>
    );
  };
  return (
    <Pseudo extra={locale === 'de' ? { ...EN, ...DE } : EN}>
      <Frame />
    </Pseudo>
  );
}

const navLinks = (): string[] => screen.getAllByRole('link').filter((a) => a.hasAttribute('data-nav-item')).map((a) => a.textContent ?? '');

describe('workbench — one fixture product, several people', () => {
  it('renders the landmarks once and the navigation of a member, with the active page marked', () => {
    const { container } = render(<Product principal="member" entitlements={[]} pageId="sales.orders" pseudo />);
    expect(container.querySelectorAll('main')).toHaveLength(1);
    expect(container.querySelectorAll('[role="banner"]')).toHaveLength(1);
    expect(screen.getAllByRole('navigation').length).toBeGreaterThanOrEqual(1);
    expect(container.querySelectorAll('a.shell-skip-link').length).toBeGreaterThanOrEqual(1);
    const labels = navLinks().join('|');
    expect(labels).toMatch(/Quotes/);
    expect(labels).toMatch(/Orders/i);
    expect(labels).not.toMatch(/Pricing/);
    const active = container.querySelector('a[aria-current="page"]');
    expect(active?.textContent).toMatch(/orders/i);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Orders/);
  });

  it('a viewer gets fewer entries than a member, a person without rights only the open ones', () => {
    render(<Product principal="viewer" entitlements={[]} pageId="sales.orders" pseudo />);
    const viewer = navLinks();
    cleanup();
    render(<Product principal="member" entitlements={[]} pageId="sales.orders" pseudo />);
    const member = navLinks();
    cleanup();
    render(<Product principal="nobody" entitlements={[]} pageId="admin.home" pseudo />);
    const nobody = navLinks();
    expect(viewer.length).toBeLessThan(member.length);
    expect(nobody.length).toBeLessThan(viewer.length);
    expect(nobody.join('|')).toMatch(/Home/);
    expect(nobody.join('|')).not.toMatch(/Orders|Quotes/);
  });

  it('the entitlement opens the pricing page for an admin', () => {
    render(<Product principal="admin" entitlements={['feature.pricing']} pageId="sales.pricing" pseudo />);
    expect(navLinks().join('|')).toMatch(/Pricing/);
    cleanup();
    render(<Product principal="admin" entitlements={[]} pageId="sales.orders" pseudo />);
    expect(navLinks().join('|')).not.toMatch(/Pricing/);
  });

  it('German labels where the catalogue has them, English where it does not', () => {
    render(<Product principal="member" entitlements={[]} pageId="sales.orders" locale="de" />);
    const labels = navLinks().join('|');
    expect(labels).toMatch(/Aufträge/);
    expect(labels).toMatch(/Angebote/);
    expect(labels).toMatch(/Home/); // page.home is not translated: falls back to en
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Aufträge');
  });

  it('pseudo-locale: nothing the frame, the sidebar and the page draw is hard-coded', () => {
    const { container } = render(<Product principal="member" entitlements={[]} pageId="sales.quotes" pseudo />);
    expect(hardCodedStrings(container)).toEqual([]);
  });

  it('moving to another page changes the heading, the active entry and the focus', () => {
    const { rerender } = render(<Product principal="member" entitlements={[]} pageId="sales.orders" pseudo />);
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
    rerender(<Product principal="member" entitlements={[]} pageId="sales.quotes" pseudo />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Quotes/);
    expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 })).toBe(document.activeElement);
  });
});
