// The layout of the app: top bar, side menu, the current screen, phone bar and the layers above them.
// Purpose: `Shell` wires route, overlays, preferences, shortcuts and update state together and provides `PrefsCtx`,
//   `NavCtx` (with the steps card of «Βοήθεια»: HelpStepsProvider), the export context and «Άνοιξε τον χάρτη…»
//   (`MapOpenProvider`) to every screen.
// Does NOT: own the store (Root), implement navigation (useRouter.ts), the keys (useShortcuts.ts) or any markup of the
//   bars and menus (TopBar.tsx, SideNav.tsx, Overlays.tsx).
// Owner layer: renderer/app. Why: it was 150 lines of hooks and markup in app.ts. Every hook is called in the same
//   order as before the split and every child re-renders with Shell, so screens refresh at the same moments.
// Covering test: test/screens-main.test.ts (shell markup), the behaviour tests (clicks and keys through App).
import { Suspense, useCallback, useEffect, useRef } from 'react';
import { appTitle } from '../../shared/brand';
import { ErrorBoundary } from '../errorBoundary';
import { ExportProvider } from '../common';
import { PrefsCtx } from '../prefs';
import { cx } from '../ui';
import { useUpd, useUpdDialog } from '../update';
import { FirstStartProvider } from './FirstStartProvider';
import { HelpStepsProvider } from './HelpStepsProvider';
import { MapOpenProvider } from './MapOpenProvider';
import { Overlays } from './Overlays';
import { PendingBar } from './PendingBar';
import { ScopeBanner } from './ScopeBanner';
import { navMenuOf } from './navMenu';
import { BottomNav, SideNav, navItem } from './SideNav';
import { TopBar } from './TopBar';
import { usePrefsState } from './hooks';
import { ScreenSlot } from './ScreenSlot';
import { useStore } from './store';
import { ScopeCtx, TotalProvider, useScope, useTotalData } from '../shared/model';
import type { AppState } from '../../shared/domain';
import { OwnPageScope, type OwnPage } from './OwnPageScope';
import { ProposeHost } from './ProposeHost';
import type { ScreenId } from './screenId';
import { useNavValue } from './useNavValue';
import { useTotalChip } from './useTotalChip';
import { useHiddenScreen } from './useHiddenScreen';
import { useOverlays, type OverlayState } from './useOverlays';
import { useRouter, type RouterState } from './useRouter';
import { useNavBadges, useShellInfo } from './useShellInfo';
import { useShortcuts } from './useShortcuts';
import { useUndoAsk } from './useUndoAsk';
import { useSizePrefs } from './useZoomKeys';
import { useMenuShown } from './useMenuShown';

/**
 * The shell. Must render inside `StoreCtx` (Root) and the toast provider. The route, the menu and its numbers follow the
 * CHOSEN scope; everything else follows the page's (`OwnPageScope`: a page of the own office reads the own store).
 */
export function Shell() {
  const { state, today } = useStore();
  const scope = useScope();
  const badges = useNavBadges();
  const overlays = useOverlays();
  const viewRef = useRef<ScreenId>('home');
  const onHidden = useHiddenScreen(viewRef);
  const router = useRouter({
    guard: overlays.guard,
    closeAll: overlays.closeAll,
    today,
    settings: state.settings,
    onHidden,
    initial: scope.startRoute,
  });
  const { route, go } = router;
  viewRef.current = route.view;
  // Hidden screens (Ρυθμίσεις › Λειτουργίες) leave every menu, with their badges.
  const shown = useMenuShown(state.settings);
  const menu = navMenuOf(route, badges, (v, params) => go(v, params), shown, state.settings);
  const goHome = useCallback(() => go('home'), [go]);
  return (
    <TotalProvider>
      <OwnPageScope view={route.view} goHome={goHome}>
        {(page) => (
          <ShellBody router={router} overlays={overlays} menu={menu} shown={shown} settings={state.settings} {...page} />
        )}
      </OwnPageScope>
    </TotalProvider>
  );
}

interface ShellBodyProps extends OwnPage {
  router: RouterState;
  overlays: OverlayState;
  menu: ReturnType<typeof navMenuOf>;
  shown: (view: ScreenId) => boolean;
  /** Of the chosen scope: a key of a screen it does not show does nothing. */
  settings: AppState['settings'];
}

/** The layout, on the store of the page. */
function ShellBody({ router, overlays, menu, shown, settings, ready, total }: ShellBodyProps) {
  const { state } = useStore();
  const scope = useScope();
  const info = useShellInfo();
  const totalChip = useTotalChip();
  const { undoAsk, dialog: undoDialog } = useUndoAsk(info.lastUndo);
  const prefsV = usePrefsState();
  const { rail } = prefsV;
  useSizePrefs(prefsV);
  const toggleRail = useCallback(() => prefsV.set('nav', rail ? 'full' : 'rail'), [prefsV.set, rail]);
  const { route, back, go, goBack, help } = router;
  const nav = useNavValue(router, overlays, state);
  useShortcuts({ undo: undoAsk, go, goBack, help, toggleRail, overlays, settings });
  const upd = useUpd();
  const [updOpen, setUpdOpen] = useUpdDialog(upd);
  // a total is this office's screen: its title and name, not the ones of the joined state
  const brand = useTotalData()?.home;
  // The title (Settings › Appearance) also shows in the window's title bar.
  const title = appTitle(brand ?? state.settings);
  useEffect(() => {
    document.title = title;
  }, [title]);
  return (
    <PrefsCtx.Provider value={prefsV}>
      <HelpStepsProvider nav={nav}>
        <MapOpenProvider>
          <FirstStartProvider>
          <ExportProvider>
            <div className={cx('shell', rail && 'is-rail')}>
              {/* on the total of «Σήμερα» the switch and the table speak of the total */}
              <ScopeCtx.Provider value={total ?? scope}>
                <TopBar
                  backTo={back.length ? back[back.length - 1].view : undefined}
                  goBack={goBack}
                  help={help}
                  title={title}
                  essos={info.essos}
                  unitN={info.unitN}
                  total={totalChip}
                  brand={brand}
                  hm={info.hm}
                  clockTip={info.clockTip}
                  lastUndo={info.lastUndo}
                  onUndo={undoAsk}
                  upd={upd}
                  onOpenUpdate={() => setUpdOpen(true)}
                  onOpenLegend={() => overlays.setOver('legend')}
                  onOpenPalette={() => overlays.setOver('palette')}
                />
              </ScopeCtx.Provider>
              <SideNav menu={menu} rail={rail} toggleRail={toggleRail} />
              <main className="main">
                <ScopeBanner />
                <ScopeCtx.Provider value={total ?? scope}>
                  <ErrorBoundary key={route.view}>
                    <Suspense fallback={<div className="empty">Φόρτωση…</div>}>
                      {ready && <ScreenSlot view={route.view} />}
                    </Suspense>
                  </ErrorBoundary>
                </ScopeCtx.Provider>
                <PendingBar />
              </main>
            </div>
            {undoDialog}
            <BottomNav menu={menu} onMore={() => overlays.setLayer({ kind: 'more' })} />
            <Overlays
              overlays={overlays}
              renderNavItem={(v) => (shown(v) ? navItem(v, false, menu) : null)}
              upd={upd}
              updOpen={updOpen}
              setUpdOpen={setUpdOpen}
            />
            <ProposeHost />
          </ExportProvider>
          </FirstStartProvider>
        </MapOpenProvider>
      </HelpStepsProvider>
    </PrefsCtx.Provider>
  );
}
