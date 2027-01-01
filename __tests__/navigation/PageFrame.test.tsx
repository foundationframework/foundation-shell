import { describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { PageFrame, type PageFrameProps } from '../../src/navigation/PageFrame.js';
import { TEMPLATE_BY_PAGE_TYPE, isFramedByShell, skeletonFor, templateFor } from '../../src/navigation/page-frame-model.js';
import { PAGE_TYPES, type PageType } from '../../src/navigation/page-contribution.js';
import { Pseudo, hardCodedStrings } from './pseudo.js';

const EXTRA = {
  'page.orders': 'Orders',
  'reason.empty.orders': 'No orders yet. Orders from the shop appear here.',
  'action.create_order': 'Create the first order',
  'reason.denied.orders': 'Only company admins can open orders. Ask one of them.',
};
const page = (over: Partial<PageFrameProps['page']> = {}): PageFrameProps['page'] => ({ id: 'sales.orders', title_key: 'page.orders', page_type: 'list', frame: 'standard', ...over });

function frame(props: Partial<PageFrameProps> = {}): ReactElement {
  return (
    <Pseudo extra={EXTRA}>
      <main id="main-content">
        <PageFrame page={page()} {...props}>
          <p data-testid="content">{props.children ?? 'rows'}</p>
        </PageFrame>
      </main>
    </Pseudo>
  );
}

describe('PageFrame — structure', () => {
  it('renders one h1 from the title key, the content, and no landmark of its own', () => {
    const { container } = render(frame());
    const h1 = screen.getAllByRole('heading', { level: 1 });
    expect(h1).toHaveLength(1);
    expect(h1[0]).toHaveTextContent(/Orders/);
    expect(screen.getByTestId('content')).toBeInTheDocument();
    // the AppShell owns main, nav and the skip link; the frame renders inside the one main
    expect(container.querySelectorAll('main, [role="main"], nav, [role="navigation"], [role="banner"]')).toHaveLength(1);
    expect(container.querySelector('.shell-page-frame')?.getAttribute('data-page-state')).toBe('ready');
  });

  it('names the page region after the page', () => {
    render(frame());
    expect(screen.getByRole('region', { name: /Orders/ })).toBeInTheDocument();
  });

  it('maps every page type to a template and a skeleton', () => {
    expect(Object.keys(TEMPLATE_BY_PAGE_TYPE).sort()).toEqual([...PAGE_TYPES].sort());
    const expected: Record<PageType, string> = { dashboard: 'dashboard', list: 'list', detail: 'detail', wizard: 'form', settings: 'settings', inbox: 'list', report: 'dashboard', embed: 'detail' };
    for (const t of PAGE_TYPES) {
      expect(templateFor(t)).toBe(expected[t]);
      expect(skeletonFor(t).lines).toBeGreaterThan(0);
      cleanup();
      const { container } = render(frame({ page: page({ page_type: t }) }));
      expect(container.querySelector('[data-page-variant]')?.getAttribute('data-page-variant')).toBe(expected[t]);
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    }
  });

  it('a custom frame is handed through untouched: no heading, no template, no state panel', () => {
    expect(isFramedByShell('custom')).toBe(false);
    const { container } = render(frame({ page: page({ frame: 'custom' }), state: { state: 'failed', request_id: 'r1', retryable: true } }));
    expect(screen.queryAllByRole('heading')).toHaveLength(0);
    expect(container.querySelector('[data-page-variant]')).toBeNull();
    expect(screen.getByTestId('content')).toBeInTheDocument();
    expect(container.querySelector('.shell-page-frame')?.getAttribute('data-frame')).toBe('custom');
  });
});

describe('PageFrame — the states', () => {
  it('loading: a skeleton the shape of the page, the content is not rendered, the load is announced', () => {
    const { container } = render(frame({ state: { state: 'loading' }, page: page({ page_type: 'list' }) }));
    expect(screen.queryByTestId('content')).toBeNull();
    expect(container.querySelector('.ottili-skeleton--row')).not.toBeNull();
    expect(container.querySelector('.ottili-skeleton__line')).not.toBeNull();
    expect(container.querySelector('[role="status"]')).not.toBeNull();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    cleanup();
    const detail = render(frame({ state: { state: 'loading' }, page: page({ page_type: 'detail' }) }));
    expect(detail.container.querySelector('.ottili-skeleton--text')).not.toBeNull();
    cleanup();
    const report = render(frame({ state: { state: 'loading' }, page: page({ page_type: 'report' }) }));
    expect(report.container.querySelector('.ottili-skeleton--chart')).not.toBeNull();
  });

  it('empty: shows the reason and offers the next action', () => {
    const onAction = vi.fn();
    render(frame({ state: { state: 'empty', reason_key: 'reason.empty.orders' }, emptyAction: { labelKey: 'action.create_order', onAction } }));
    expect(screen.getByText(/No orders yet/)).toBeInTheDocument();
    expect(screen.queryByTestId('content')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Create the first order/ }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('empty without a next action offers no button of its own', () => {
    render(frame({ state: { state: 'empty', reason_key: 'reason.empty.orders' } }));
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('failed: retry is bound, the support reference is shown, the raw error is not', () => {
    const onRetry = vi.fn();
    render(frame({ state: { state: 'failed', request_id: 'req-123', retryable: true }, onRetry, supportId: 'req-123' }));
    fireEvent.click(screen.getByRole('button', { name: /Retry|Try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/req-123/)).toBeInTheDocument();
    expect(screen.queryByTestId('content')).toBeNull();
  });

  it('permission denied: says who can do it (reason key) and offers to request access', () => {
    const onRequestAccess = vi.fn();
    render(frame({ state: { state: 'permission_denied', reason_key: 'reason.denied.orders' }, onRequestAccess }));
    expect(screen.getByText(/Only company admins can open orders/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /access/i }));
    expect(onRequestAccess).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('content')).toBeNull();
  });

  it('stale: refresh is bound', () => {
    const onRetry = vi.fn();
    const { container } = render(frame({ state: { state: 'stale', as_of: '2026-10-27T08:00:00Z' }, onRetry }));
    expect(container.querySelector('.shell-page-frame')?.getAttribute('data-page-state')).toBe('stale');
    fireEvent.click(screen.getByRole('button'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('degraded: retry is bound when the service is retryable', () => {
    const onRetry = vi.fn();
    render(frame({ state: { state: 'degraded', service_id: 'search', retryable: true }, onRetry }));
    fireEvent.click(screen.getByRole('button'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('a blocking state replaces the content; ready shows it again', () => {
    const { rerender } = render(frame({ state: { state: 'failed', request_id: 'r', retryable: true } }));
    expect(screen.queryByTestId('content')).toBeNull();
    rerender(frame({ state: { state: 'ready' } }));
    expect(screen.getByTestId('content')).toBeInTheDocument();
  });
});

describe('PageFrame — focus', () => {
  it('moves the focus to the heading when the page appears', () => {
    render(frame());
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(document.activeElement).toBe(h1);
    expect(h1.getAttribute('tabindex')).toBe('-1');
  });

  it('moves it again when the page changes, and not when only the state changes', () => {
    const { rerender } = render(frame());
    const outside = document.createElement('button');
    document.body.appendChild(outside);
    outside.focus();
    rerender(frame({ state: { state: 'loading' } })); // same page, other state: the focus stays where the user put it
    expect(document.activeElement).toBe(outside);
    rerender(frame({ page: page({ id: 'sales.quotes' }) })); // other page: the heading takes the focus
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
    outside.remove();
  });

  it('does not steal the focus from a control inside the page', () => {
    render(
      <Pseudo extra={EXTRA}>
        <main>
          <PageFrame page={page({ id: 'sales.search' })}>
            <input aria-label="inside" autoFocus />
          </PageFrame>
        </main>
      </Pseudo>,
    );
    expect(document.activeElement).toBe(screen.getByLabelText('inside'));
  });

  it('can be switched off', () => {
    render(frame({ focusOnPageChange: false }));
    expect(document.activeElement).not.toBe(screen.getByRole('heading', { level: 1 }));
  });
});

describe('PageFrame — pseudo-locale (blueprint 25.9): nothing is hard-coded', () => {
  const states: PageFrameProps['state'][] = [
    { state: 'ready' },
    { state: 'loading' },
    { state: 'empty', reason_key: 'reason.empty.orders' },
    { state: 'failed', request_id: 'req-9', retryable: true },
    { state: 'permission_denied', reason_key: 'reason.denied.orders' },
    { state: 'stale', as_of: '2026-10-27T08:00:00Z' },
    { state: 'degraded', service_id: 'search', retryable: true },
    { state: 'offline' },
    { state: 'entitlement_locked', capability_id: 'feature.pricing' },
  ];
  // FG-SHELL-01 (docs/coord/foundation-gaps.md): `presentState('stale')` hard-codes "as of <ISO>".
  // The allowance is a tripwire in both directions: when foundation-design fixes it this test goes
  // red and the allowance has to go.
  const KNOWN_GAPS: Readonly<Record<string, readonly string[]>> = { stale: ['text: as of 2026-10-27T08:00:00Z'] };

  for (const state of states) {
    it(`${state?.state}: every visible string and accessible name comes from the catalogue`, () => {
      const handlers = { onRetry: () => undefined, onRequestAccess: () => undefined, onUpgrade: () => undefined, onConnect: () => undefined };
      const { container } = render(
        <Pseudo extra={EXTRA}>
          <main>
            <PageFrame
              page={page()}
              {...(state === undefined ? {} : { state })}
              {...handlers}
              emptyAction={{ labelKey: 'action.create_order', onAction: () => undefined }}
              description={<Pseudo extra={EXTRA}>{'⟦page description⟧'}</Pseudo>}
            >
              {'⟦content⟧'}
            </PageFrame>
          </main>
        </Pseudo>,
      );
      expect(hardCodedStrings(container)).toEqual([...(KNOWN_GAPS[state?.state ?? ''] ?? [])]);
    });
  }
});
