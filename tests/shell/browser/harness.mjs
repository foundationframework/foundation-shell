// PLT-W1-62 — the browser harness of the app shell.
//
// The harness mounts the real shell components — the frame, the topbar, the sidebar, the
// company and product switchers, the notification bell, the account menu, the global search,
// the breadcrumbs, the status banner, the shortcut framework, the session-expired modal and
// the page template — exactly the way a product wires them, and lets the browser conformance
// run drive them.
//
// What the harness proves: how the shell *reacts* to a bootstrap, a company switch, a 401 and
// a dead platform host, and whether the result is operable by keyboard and by screen reader.
// What it does not prove: that the gateway produces the bootstrap (the gateway's own suite
// covers that) and that the design system's stylesheet is the one a product ships (the design
// gate covers that). The harness is a fixture, not a mock of a service.

import { createElement as h, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Dialog, HelpPanel, UiProvider, createDocsIndex, themeStyleElement } from '@ottili/foundation-ui';
import { closeOverlay, onOverlayChange, openOverlay } from '@ottili/foundation-ui/behaviour';
import { DE, DEFAULT_APPEARANCE, EN, PLATFORM_TOKENS, resolveTheme } from '@ottili/foundation-design';
import { createTranslator } from '@ottili/foundation-core/i18n';
import { attachShell } from '../../../src/attach.ts';
import {
  AppShell,
  Brand,
  Breadcrumbs,
  CompanySwitcher,
  MobileNav,
  ProductSwitcher,
  ShellSidebar,
  Topbar,
} from '../../../src/index.ts';
import {
  NotificationBell,
  ShellErrorBoundary,
  ShellModuleFrame,
  ShellGlobalSearch,
  ShellPageTemplate,
  ShellSessionExpired,
  ShellShortcutProvider,
  ShellStatusBanner,
  ShellUserMenu,
  formatChord,
  formatRelativeTime,
  isMacUserAgent,
  useSessionExpired,
  useShellShortcut,
  useShellShortcuts,
} from '../../../src/shell/index.ts';
import '../../../../foundation-ui/src/styles.css';

import { DEEP_BREADCRUMBS, HarnessSearchError, HarnessSearchField, useHarnessStates } from './harness-states.mjs';
import {
  ACTOR,
  BREADCRUMBS,
  COMPANIES,
  NAV_LABELS,
  ROUTES,
  UNAVAILABLE_COMPANY_IDS,
  inboxSnapshot,
  productsFor,
  resolveNavigationFor,
} from './fixtures.mjs';


const DOCS_INDEX = createDocsIndex([]);

/**
 * The frame's disclosure controls, the ones whose own handler already owns the toggle.
 *
 * The behaviour layer's delegated click handler looks for `data-ottili-controls` and toggles
 * what it finds, in the capture phase — before the component's own React handler runs. The
 * components listed here carry both, and their handler reads `aria-expanded` to decide what to
 * do, so the delegated handler opens the menu and the component closes it again: a menu that
 * opens and closes in the same click. They belong to another job (cross-job request CJ-0006),
 * so the harness reverts the delegated handler's action for exactly these controls, which
 * leaves the component's own handler as the single owner of the toggle — the behaviour the
 * design system's own `MenuButton` has, and the behaviour this job's own disclosures now have
 * (see `src/shell/overlayOpen.ts`). Everything else the behaviour layer does — the roving tab
 * index, the Escape-to-close, the focus trap, the focus restore — stays active.
 */
const FRAME_DISCLOSURES = ['[data-switcher="company"]', '[data-switcher="product"]', '.shell-nav-toggle'];

/**
 * Reads the live shortcut registry from inside the provider.
 *
 * The registry is the provider's context, so a component outside the provider cannot read it —
 * `useShellShortcuts()` returns an empty list there. The help dialog and the conformance run
 * both need the chords that are actually registered, so the probe reports them upwards.
 */
function ShortcutRegistry({ onRegistry }) {
  const registered = useShellShortcuts();
  useEffect(() => {
    onRegistry(registered.map((shortcut) => ({ keys: shortcut.keys, label: shortcut.label })));
  }, [onRegistry, registered]);
  return null;
}


function resolveViewport() {
  if (typeof window === 'undefined') return 'desktop';
  const width = window.innerWidth;
  if (width < 640) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

/**
 * The platform the harness renders the chords for.
 *
 * The help dialog and the search trigger both show the key the actor has to press, so both
 * have to agree on the platform — and the platform is the one the browser runs on.
 */
function detectPlatform() {
  if (typeof navigator === 'undefined') return 'other';
  return isMacUserAgent(navigator.userAgent) ? 'mac' : 'other';
}

/**
 * A component that registers a chord through the render-time hook.
 *
 * The provider's `shortcuts` prop is the controlled path; the hook is the path a product uses
 * when a component owns its own chord. The conformance run needs both, and needs the hook's
 * chord to leave the registry again when the component unmounts — so the harness unmounts the
 * component itself (the element below renders nothing), not just its output.
 */
function ShortcutProbe({ onFire }) {
  const shortcut = useMemo(
    () => ({ keys: 'Mod+Alt+S', label: 'Shortcut probe', action: onFire }),
    [onFire],
  );
  useShellShortcut(shortcut);
  // The probe is a fixture, not product content: it stays in the accessibility tree (the
  // region rule needs to see that it is inside the main landmark) but it does not show up in
  // the screenshots a human looks at.
  return h(
    'span',
    { 'data-harness-region': 'shortcut-probe', className: 'ottili-visually-hidden' },
    'probe',
  );
}

/**
 * A child that fails to render while the harness is in the error state.
 *
 * The error boundary of the shell is a class component: only a render throw reaches it, so the
 * harness has to throw one. The boundary is the shell's own component, and the retry it offers
 * is the next action the actor needs in that state — so the run has to be able to reach it.
 */
function ExplodingChild({ explode, children }) {
  if (explode) throw new Error('harness: the module frame failed to render');
  return children;
}

/**
 * A module whose chunk never arrives.
 *
 * The loading state of the frame is a real state a product spends time in, and it is the one
 * the actor waits in. A promise that never settles is the honest way to hold the frame in it:
 * the Suspense fallback is rendered, and it stays rendered until the harness leaves the state.
 */
const NEVER_LOADS = lazy(() => new Promise(() => {}));

/**
 * The shell application.
 *
 * Every piece of state the browser run needs to observe is reachable through
 * `window.__shell`, and every state the run needs to reach is reachable through the UI — the
 * test API never invents a state the product cannot produce.
 */
function ShellHarness() {
  const [companyId, setCompanyId] = useState('co_alpha');
  const [route, setRoute] = useState('/hq/orders');
  const [connectivity, setConnectivity] = useState('online');
  const [helpOpen, setHelpOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [viewport, setViewport] = useState(resolveViewport);
  const [unread, setUnread] = useState(2);
  const [inboxMode, setInboxMode] = useState('full');
  const [frameError, setFrameError] = useState(false);
  const [moduleMode, setModuleMode] = useState('off');
  const [bellOpens, setBellOpens] = useState(0);
  const [bellCloses, setBellCloses] = useState(0);
  const [menuOpens, setMenuOpens] = useState(0);
  const [menuCloses, setMenuCloses] = useState(0);
  const [searchOpens, setSearchOpens] = useState(0);
  const [frameRetries, setFrameRetries] = useState(0);
  const [probeMounted, setProbeMounted] = useState(true);
  const [probeFires, setProbeFires] = useState(0);
  const [registry, setRegistry] = useState([]);
  const [direction, setDirection] = useState('ltr');
  // The states only the conformance run needs; the harness itself stays the shell as a
  // product wires it.
  const { sessionBusy, searchInvalid, deepBreadcrumbs, api: harnessStates } = useHarnessStates();
  const { expired, markExpired, clear } = useSessionExpired();

  const company = COMPANIES.find((candidate) => candidate.company_id === companyId) ?? COMPANIES[0];
  const locale = company.locale;
  const catalogue = locale === 'de' ? DE : EN;
  const translate = useMemo(() => createTranslator(catalogue), [catalogue]);

  /** The shell's own copy: the catalogue first, the fixture's navigation labels second. */
  const t = useCallback(
    (key) => {
      const known = catalogue[key];
      if (known !== undefined) return known;
      const nav = NAV_LABELS[locale];
      return nav[key] ?? key;
    },
    [catalogue, locale],
  );

  const navigation = useMemo(() => resolveNavigationFor(companyId), [companyId]);
  const products = useMemo(() => productsFor(companyId), [companyId]);

  // The theme, the locale and the capabilities travel with the company: a switch re-propagates
  // all three without a reload, which is what the browser run asserts.
  const uiValue = useMemo(
    () => ({
      theme: resolveTheme(PLATFORM_TOKENS, 'ottili', {
        ...DEFAULT_APPEARANCE,
        density: company.density,
        direction,
      }),
      locale,
      translate: (key, values) => translate(key, values),
      localization: { locale, timezone: company.timezone, currency: company.currency },
    }),
    [company.density, company.currency, company.timezone, direction, locale, translate],
  );

  const openHelp = useCallback(() => openOverlay('shell-help', document.activeElement), []);
  const openPalette = useCallback(() => openOverlay('shell-palette', document.activeElement), []);

  const onProbeFire = useCallback(() => setProbeFires((count) => count + 1), []);

  const shortcuts = useMemo(
    () => [
      { keys: 'Mod+K', label: t('foundation.command.palette'), action: () => openPalette() },
      { keys: 'Mod+?', label: t('foundation.command.category.help'), action: () => openHelp() },
      {
        keys: 'Mod+Shift+P',
        label: t('foundation.action.create_first'),
        action: () => setRoute('/hq/customers'),
      },
    ],
    [t],
  );

  // The live registry arrives from the probe inside the provider.
  const onRegistry = useCallback((next) => setRegistry(next), []);

  // The overlay layer owns the open state; the React state only mirrors it, exactly as the
  // notification bell does.
  useEffect(
    () =>
      onOverlayChange((id, isOpen) => {
        if (id === 'shell-help') setHelpOpen(isOpen);
        if (id === 'shell-palette') setPaletteOpen(isOpen);
      }),
    [],
  );

  const onSwitchCompany = useCallback(
    (plan, target) => {
      setCompanyId(target.company_id);
      setRoute(plan.targetHref.replace(/^\/c\/[^/]+/, '') || '/hq/orders');
    },
    [],
  );

  /** The platform host probe: a real request, a real failure. */
  const probePlatform = useCallback(async () => {
    try {
      const response = await fetch('/api/platform/health', { cache: 'no-store' });
      if (!response.ok) throw new Error(`status ${response.status}`);
      setConnectivity('online');
      return 'online';
    } catch {
      setConnectivity('offline');
      return 'offline';
    }
  }, []);

  /** A data request: a 401 expires the session, the way the gateway reports it. */
  const loadOrders = useCallback(async () => {
    try {
      const response = await fetch('/api/platform/orders', { cache: 'no-store' });
      if (response.status === 401) {
        markExpired();
        return 'expired';
      }
      if (!response.ok) throw new Error(`status ${response.status}`);
      return 'ok';
    } catch {
      setConnectivity('offline');
      return 'offline';
    }
  }, [markExpired]);

  const reauth = useCallback(() => {
    clear();
    window.location.assign(`/login?returnTo=${encodeURIComponent(route)}`);
  }, [clear, route]);

  /** Expires the server-side session, so the next data request really answers 401. */
  const expireServerSession = useCallback(async () => {
    const response = await fetch('/api/platform/session', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ state: 'expired' }),
    });
    return response.status;
  }, []);

  /** Takes the platform host away: the next health probe fails at the network level. */
  const setPlatformOutage = useCallback(async (active) => {
    const response = await fetch('/api/platform/outage', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ active: active === true }),
    });
    return response.status;
  }, []);

  // The behaviour layer is wired once, the way a product wires it: the shell's `attachShell()`
  // owns the roving tab index, the Escape-to-close and the focus restore.
  useEffect(() => {
    const disposer = attachShell();
    const root = document.getElementById('root');
    if (root === null) return disposer;
    // The revert runs on the React root container, which is below the document: the delegated
    // handler is registered on the document in the capture phase, so it has already acted by
    // the time this listener runs, and the component's own handler runs after it.
    const onCapture = (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const trigger = FRAME_DISCLOSURES.map((selector) => target.closest(selector)).find((found) => found !== null);
      if (trigger === null) return;
      const id = trigger.getAttribute('data-ottili-controls') ?? trigger.getAttribute('aria-controls');
      if (id === null) return;
      const overlay = document.getElementById(id);
      if (overlay === null) return;
      if (overlay.hidden) openOverlay(id, trigger);
      else closeOverlay(id);
    };
    root.addEventListener('click', onCapture, true);
    return () => {
      root.removeEventListener('click', onCapture, true);
      disposer();
    };
  }, []);

  // The viewport is the caller's decision (ADR-0021): the harness measures it and hands the
  // class down, so the narrow-viewport layout is the one a product would render.
  useEffect(() => {
    const onResize = () => setViewport(resolveViewport());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // The navigation is a client-side router: the shell draws real links, the harness keeps the
  // page alive so a route change is not a document load.
  useEffect(() => {
    const onClick = (event) => {
      const anchor = event.target instanceof Element ? event.target.closest('a[data-nav-item]') : null;
      if (anchor === null) return;
      event.preventDefault();
      setRoute(anchor.getAttribute('href') ?? '/hq/orders');
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  // The direction travels with the document, the way a product's locale does.
  useEffect(() => {
    document.documentElement.dir = direction;
    document.documentElement.lang = locale;
  }, [direction, locale]);

  // The page title is the screen reader's first answer; it names the page, not the app.
  const page = ROUTES[route] ?? ROUTES['/hq/orders'];
  useEffect(() => {
    document.title = `${t(page.titleKey)} — Ottili`;
  }, [page.titleKey, t]);

  // The test API. It drives the same state the UI drives; it never invents one.
  useEffect(() => {
    window.__shell = {
      state: () => ({
        companyId,
        companyName: company.display_name,
        route,
        connectivity,
        helpOpen,
        paletteOpen,
        expired,
        viewport,
        unread,
        locale,
        direction,
        density: company.density,
        probeMounted,
        probeFires,
        inboxMode,
        frameError,
        moduleMode,
        bellOpens,
        bellCloses,
        menuOpens,
        menuCloses,
        searchOpens,
        frameRetries,
        navIds: navigation.map((entry) => entry.item.id),
        productIds: products.map((product) => product.product_id),
      }),
      setCompany: (id) => setCompanyId(id),
      setConnectivity: (state) => setConnectivity(state),
      setRoute: (next) => setRoute(next),
      setDirection: (next) => setDirection(next),
      setProbeMounted: (next) => setProbeMounted(next === true),
      setUnread: (next) => setUnread(next),
      setInbox: (mode) => setInboxMode(mode),
      setFrameError: (next) => setFrameError(next === true),
      setModuleMode: (mode) => setModuleMode(mode),
      setSessionBusy: (next) => harnessStates.setSessionBusy(next === true),
      setSearchInvalid: (next) => harnessStates.setSearchInvalid(next === true),
      setDeepBreadcrumbs: (next) => harnessStates.setDeepBreadcrumbs(next === true),
      openHelp,
      closeHelp: () => closeOverlay('shell-help'),
      openPalette,
      shortcuts: () => registry,
      text: (key) => t(key),
      probePlatform,
      loadOrders,
      expireServerSession,
      setPlatformOutage,
      expireSession: markExpired,
      clearExpired: clear,
    };
  }, [
    company.density,
    company.display_name,
    companyId,
    connectivity,
    direction,
    expired,
    frameError,
    frameRetries,
    helpOpen,
    inboxMode,
    loadOrders,
    locale,
    moduleMode,
    navigation,
    sessionBusy,
    searchInvalid,
    deepBreadcrumbs,
    openHelp,
    openPalette,
    paletteOpen,
    probeFires,
    probeMounted,
    products,
    probePlatform,
    registry,
    route,
    bellOpens,
    bellCloses,
    menuOpens,
    menuCloses,
    searchOpens,
    unread,
    viewport,
  ]);

  const breadcrumbs = (deepBreadcrumbs ? DEEP_BREADCRUMBS : BREADCRUMBS).map((crumb) => ({
    labelKey: crumb.labelKey,
  }));
  // The inbox snapshot the bell renders. The three modes are the three states a notification
  // centre is in: the data is still arriving, the inbox is empty, or the inbox has items.
  const snapshot = useMemo(() => {
    const base = inboxSnapshot(locale);
    if (inboxMode === 'empty') return { ...base, items: [], unreadCount: 0, loaded: true };
    if (inboxMode === 'loading') return { ...base, items: [], unreadCount: 0, loaded: false };
    return { ...base, unreadCount: unread };
  }, [unread, locale, inboxMode]);
  const currentProduct = products.find((product) => product.product_id === 'hq') ?? products[0];

  const topbar = h(
    Topbar,
    {
      brand: h(Brand, { productName: 'Ottili', companyName: company.display_name, href: '/' }),
      companySwitcher: h(CompanySwitcher, {
        companies: COMPANIES,
        currentCompany: company,
        currentPathname: route,
        productDefaultPath: '/hq/orders',
        unavailableCompanyIds: UNAVAILABLE_COMPANY_IDS,
        onSwitch: onSwitchCompany,
      }),
      productSwitcher: h(ProductSwitcher, {
        products,
        currentProductId: currentProduct?.product_id ?? 'hq',
        translate: t,
      }),
      onOpenSearch: () => openPalette(),
      searchLabel: t('foundation.command.input_label'),
      // The hint is the key the actor has to press, so it is written for the platform the
      // browser runs on. The topbar's own default is the Mac glyph on every platform
      // (cross-job request CJ-0016).
      searchHint: formatChord('Mod+K', detectPlatform()),
      notifications: h(
        NotificationBell,
        {
          snapshot,
          onMarkAllRead: () => setUnread(0),
          onOpen: () => setBellOpens((count) => count + 1),
          onClose: () => setBellCloses((count) => count + 1),
          children: h(
            'ul',
            { className: 'shell-harness__notifications' },
            snapshot.items.map((item) =>
              h(
                'li',
                { key: item.id },
                h('span', null, item.title),
                h(
                  'span',
                  { className: 'shell-harness__notification-time' },
                  formatRelativeTime(
                    Date.parse(item.created_at),
                    Date.parse('2026-10-21T10:00:00Z'),
                    locale,
                  ),
                ),
              ),
            ),
          ),
        },
      ),
      account: h(
        ShellUserMenu,
        {
          actor: { name: ACTOR.name },
          onOpen: () => setMenuOpens((count) => count + 1),
          onClose: () => setMenuCloses((count) => count + 1),
          children: [
            h('button', { type: 'button', role: 'menuitem', key: 'profile' }, t('foundation.command.category.help')),
            h('button', { type: 'button', role: 'menuitem', key: 'signout' }, t('foundation.action.reconnect')),
          ],
        },
      ),
    },
  );

  const sidebar = h(ShellSidebar, {
    items: navigation,
    activeItemId: `nav.${route.split('/').filter(Boolean).join('.')}`,
    translate: t,
    labelKey: 'foundation.navigation.primary',
  });

  const mobileNav = h(MobileNav, {
    label: t('foundation.navigation.primary'),
    viewportClass: viewport,
    items: navigation.map((entry) => ({
      id: entry.item.id,
      label: t(entry.item.label_key),
      href: entry.href,
      current: entry.href === route,
    })),
  });

  return h(
    UiProvider,
    { value: uiValue },
    themeStyleElement([uiValue.theme]),
    h(
      'div',
      { className: 'shell-harness', 'data-shell-region': 'harness' },
      h(ShellShortcutProvider, { shortcuts, onOpenHelp: openHelp },
        h(ShortcutRegistry, { onRegistry }),
        h(ShellStatusBanner, {
          state: connectivity,
          onDismiss: () => setConnectivity('online'),
        }),
        h(
          AppShell,
          {
            topbar,
            sidebar,
            viewport,
            labels: {
              // Every landmark carries its own name: two landmarks with the same name are
              // indistinguishable for a screen-reader user, and the run proves it with axe.
              skipToContent: t('foundation.navigation.skip_to_content'),
              skipToNavigation: t('foundation.navigation.skip_to_navigation'),
              mainLandmark: t('foundation.navigation.main'),
              navigationLandmark: t('foundation.navigation.primary'),
              openNavigation: t('foundation.navigation.open_navigation'),
              closeNavigation: t('foundation.navigation.close_navigation'),
              inspector: t('foundation.navigation.inspector'),
              closeInspector: t('foundation.navigation.close_inspector'),
              workbench: t('foundation.command.palette'),
            },
          },
          h(Breadcrumbs, { items: breadcrumbs, translate: t }),
          h(
            ShellPageTemplate,
            {
              variant: page.variant,
              title: t(page.titleKey),
              description: t('page.description'),
              actions: h(
                'button',
                { type: 'button', onClick: loadOrders, 'data-harness-action': 'load-orders' },
                t('foundation.action.create_first'),
              ),
            },
            h(
              ShellErrorBoundary,
              {
                frameName: t(page.titleKey),
                onRetry: () => {
                  setFrameRetries((count) => count + 1);
                  setFrameError(false);
                },
                labels: {
                  heading: t('foundation.state.failed.title'),
                  body: t('foundation.state.failed.safe_detail'),
                  retry: t('foundation.action.retry'),
                },
              },
              h(
                ExplodingChild,
                { explode: frameError },
                h('p', { 'data-harness-region': 'content' }, t('page.content')),
              ),
              moduleMode === 'loading'
                ? h(ShellModuleFrame, {
                    module: NEVER_LOADS,
                    frameName: t(page.titleKey),
                    labels: {
                      loading: t('foundation.state.loading.title'),
                      loadingRegionLabel: t('foundation.state.loading.title'),
                      frameLabel: t('foundation.navigation.main'),
                    },
                  })
                : null,
              // The probe lives inside the main landmark: content outside every landmark is
              // content a screen reader cannot reach by its landmark keys.
              probeMounted ? h(ShortcutProbe, { onFire: onProbeFire }) : null,
            ),
          ),
        ),
        viewport === 'mobile' ? mobileNav : null,
        h(ShellGlobalSearch, {
          onOpen: () => {
            setSearchOpens((count) => count + 1);
            openPalette();
          },
          chord: 'Mod+K',
        }),
        h(
          Dialog,
          {
            id: 'shell-help',
            open: helpOpen,
            title: t('foundation.command.category.help'),
            actions: h(
              'button',
              { type: 'button', onClick: () => closeOverlay('shell-help') },
              t('foundation.action.dismiss'),
            ),
          },
          h(HelpPanel, {
            routeId: route,
            index: DOCS_INDEX,
            query: '',
            shortcuts: registry,
            platform: detectPlatform(),
          }),
        ),
        h(
          Dialog,
          {
            id: 'shell-palette',
            open: paletteOpen,
            title: t('foundation.command.palette'),
            actions: h(
              'button',
              { type: 'button', onClick: () => closeOverlay('shell-palette') },
              t('foundation.action.dismiss'),
            ),
          },
          h(HarnessSearchField, {
            invalid: searchInvalid,
            label: t('foundation.command.input_label'),
          }),
          h(HarnessSearchError, { label: searchInvalid ? t('foundation.state.failed.title') : '' }),
        ),
        expired ? h(ShellSessionExpired, { onReauth: reauth, busy: sessionBusy }) : null,
      ),
    ),
  );
}

const container = document.getElementById('root');
createRoot(container).render(h(ShellHarness));
