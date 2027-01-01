// PLT-W1-62 — the performance harness of the app shell.
//
// The harness mounts the shell with the largest data sets the platform supports and lets the
// browser run measure what that costs: the render time of the navigation, the render time of
// the notification inbox, and what a mount/unmount cycle leaves behind in the heap, in the
// listeners and in the observers.
//
// The page renders the real components, in the real design system, with the real catalogue.
// What it measures is the shell's own cost — not a mock's.
//
// The listeners and the observers are instrumented *before* the first mount, so a component
// that binds a listener or connects an observer and forgets to release it is counted, not
// guessed at.

import { createElement as h, useCallback, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { UiProvider, themeStyleElement } from '@ottili/foundation-ui';
import { DEFAULT_APPEARANCE, EN, PLATFORM_TOKENS, resolveTheme } from '@ottili/foundation-design';
import { AppShell, Brand, ShellSidebar, Topbar } from '../../../src/index.ts';
import { NotificationBell, ShellBreadcrumbs, ShellPageTemplate } from '../../../src/shell/index.ts';
import '../../../../foundation-ui/src/styles.css';

/** The listeners that are bound right now, per target and per event type. */
const listeners = new Map();
/** The observers that were created and the ones that were disconnected. */
let observersCreated = 0;
let observersDisconnected = 0;
/** Where the observers were created, so a leak can be named. */
const observerSites = [];

/** Counts the listeners a target holds, so a leak shows up as a growing number. */
function countListeners(target) {
  const bucket = listeners.get(target);
  if (bucket === undefined) return 0;
  let total = 0;
  for (const count of bucket.values()) total += count;
  return total;
}

/** The event types a target holds listeners for. */
function listenerTypes(target) {
  const bucket = listeners.get(target);
  if (bucket === undefined) return [];
  return [...bucket.entries()].filter(([, count]) => count > 0).map(([type]) => type);
}

function instrumentListeners() {
  const proto = EventTarget.prototype;
  const originalAdd = proto.addEventListener;
  const originalRemove = proto.removeEventListener;
  proto.addEventListener = function patchedAdd(type, listener, options) {
    const bucket = listeners.get(this) ?? new Map();
    bucket.set(type, (bucket.get(type) ?? 0) + 1);
    listeners.set(this, bucket);
    return originalAdd.call(this, type, listener, options);
  };
  proto.removeEventListener = function patchedRemove(type, listener, options) {
    const bucket = listeners.get(this);
    if (bucket !== undefined && bucket.has(type)) {
      const next = bucket.get(type) - 1;
      if (next <= 0) bucket.delete(type);
      else bucket.set(type, next);
    }
    return originalRemove.call(this, type, listener, options);
  };
}

function instrumentObservers() {
  for (const name of ['MutationObserver', 'ResizeObserver', 'IntersectionObserver']) {
    const Original = window[name];
    if (Original === undefined) continue;
    class Tracked extends Original {
      constructor(...args) {
        super(...args);
        observersCreated += 1;
        observerSites.push(new Error('observer').stack?.split('\n').slice(1, 4).join(' | ') ?? 'unknown');
      }

      disconnect(...args) {
        observersDisconnected += 1;
        return super.disconnect(...args);
      }
    }
    window[name] = Tracked;
  }
}

instrumentListeners();
instrumentObservers();

/** The navigation the shell renders: one entry per row. */
function navigationFor(rows) {
  return Array.from({ length: rows }, (_, index) => ({
    item: {
      id: `nav.entry.${index}`,
      label_key: 'nav.entry',
      route: `/hq/entry-${index}`,
      icon: null,
    },
    depth: 1,
    href: `/hq/entry-${index}`,
    permitted: true,
  }));
}

/** The inbox the bell renders: one notification per row. */
function inboxFor(rows) {
  return {
    items: Array.from({ length: rows }, (_, index) => ({
      id: `n_${index}`,
      title: `Notification ${index}`,
      created_at: '2026-10-21T09:12:00Z',
    })),
    unreadCount: rows,
    loaded: true,
  };
}

/** The shell under measurement. */
function PerfShell({ rows, scenario }) {
  const translate = useCallback((key) => EN[key] ?? key, []);
  const uiValue = useMemo(
    () => ({
      theme: resolveTheme(PLATFORM_TOKENS, 'ottili', DEFAULT_APPEARANCE),
      locale: 'en',
      translate,
      localization: { locale: 'en', timezone: 'UTC', currency: 'EUR' },
    }),
    [translate],
  );
  const navigation = useMemo(() => navigationFor(rows), [rows]);
  const snapshot = useMemo(() => inboxFor(rows), [rows]);

  const topbar = h(Topbar, {
    brand: h(Brand, { productName: 'Ottili', companyName: 'Alpha Werk GmbH', href: '/' }),
    onOpenSearch: () => {},
    searchLabel: 'Search',
    notifications: h(
      NotificationBell,
      {
        snapshot,
        children: h(
          'ul',
          null,
          snapshot.items.map((item) => h('li', { key: item.id }, item.title)),
        ),
      },
    ),
  });

  const sidebar = h(ShellSidebar, {
    items: scenario === 'navigation' ? navigation : navigationFor(8),
    activeItemId: 'nav.entry.0',
    translate,
    labelKey: 'foundation.navigation.primary',
  });

  return h(
    UiProvider,
    { value: uiValue },
    themeStyleElement([uiValue.theme]),
    h(
      AppShell,
      {
        topbar,
        sidebar,
        viewport: 'desktop',
        labels: {
          skipToContent: 'Skip to content',
          skipToNavigation: 'Skip to navigation',
          mainLandmark: 'Main',
          navigationLandmark: 'Primary',
          openNavigation: 'Open navigation',
          closeNavigation: 'Close navigation',
          inspector: 'Inspector',
          closeInspector: 'Close inspector',
          workbench: 'Command palette',
        },
      },
      h(ShellBreadcrumbs, { items: [{ label: 'HQ', href: '/hq' }, { label: 'Orders', href: '/hq/orders' }] }),
      h(
        ShellPageTemplate,
        { variant: 'list', title: 'Orders', description: 'The orders of this company.' },
        h('p', null, 'The order book of this company.'),
      ),
    ),
  );
}

const container = document.getElementById('root');
let root = null;

/** Mounts the shell with the given data size. */
function mount(rows, scenario) {
  if (root !== null) unmount();
  root = createRoot(container);
  flushSync(() => {
    root.render(h(PerfShell, { rows, scenario }));
  });
}

/** Unmounts the shell and releases everything it bound. */
function unmount() {
  if (root === null) return;
  root.unmount();
  root = null;
}

/** Waits until the scheduled work of the framework has run. */
function flush() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** The heap the page uses right now, in bytes. */
function heapUsed() {
  const memory = performance.memory;
  if (memory === undefined) return null;
  return memory.usedJSHeapSize;
}

window.__perf = {
  /**
   * Mounts the shell with the given data size and reports what the render cost.
   *
   * The render is flushed synchronously, so the measurement is the cost of the whole render
   * and not the cost of handing the work to the scheduler.
   */
  measure({ rows, scenario }) {
    unmount();
    performance.mark('shell:render:start');
    mount(rows, scenario);
    performance.mark('shell:render:end');
    performance.measure('shell:render', 'shell:render:start', 'shell:render:end');
    const [entry] = performance.getEntriesByName('shell:render');
    const result = {
      duration: entry?.duration ?? 0,
      nodes: document.getElementsByTagName('*').length,
      rows,
      scenario,
    };
    performance.clearMarks();
    performance.clearMeasures();
    return result;
  },

  /**
   * One mount/unmount cycle of the shell.
   *
   * The cycle waits for the scheduled work of the framework, because the clean-up of an
   * unmounted tree runs in a scheduled callback: a teardown that is still running is a
   * teardown that has not happened yet.
   */
  async cycle({ rows, scenario }) {
    mount(rows, scenario);
    unmount();
    await flush();
  },

  /** The counters of the page: the listeners, the observers and the size of the tree. */
  counters() {
    return {
      documentListeners: countListeners(document),
      windowListeners: countListeners(window),
      containerListeners: countListeners(container),
      documentListenerTypes: listenerTypes(document),
      windowListenerTypes: listenerTypes(window),
      observersCreated,
      observersDisconnected,
      observersLive: observersCreated - observersDisconnected,
      observerSites: observerSites.slice(0, 4),
      containerChildren: container.childNodes.length,
      nodes: document.getElementsByTagName('*').length,
    };
  },

  /** The heap the page uses right now, in bytes. */
  heap() {
    return heapUsed();
  },

  /** The state of the page. */
  state() {
    return {
      mounted: root !== null,
      heapAvailable: heapUsed() !== null,
    };
  },
};
