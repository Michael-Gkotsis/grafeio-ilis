// The layout of the app: top bar, side menu, the current screen, phone bar and the layers above them.
// Purpose: `Shell` wires route, overlays, preferences, shortcuts and update state together and provides `PrefsCtx`,
//   `NavCtx` (with the steps card of «Βοήθεια»: HelpStepsProvider), the export context and «Άνοιξε τον χάρτη…»
//   (`MapOpenProvider`) to every screen.
// Does NOT: own the store (Root), implement navigation (useRouter.ts), the keys (useShortcuts.ts) or any markup of the
//   bars and menus (TopBar.tsx, SideNav.tsx, Overlays.tsx).
// Owner layer: renderer/app. Why: it was 150 lines of hooks and markup in app.ts. Every hook is called in the same
//   order as before the split and every child re-renders with Shell, so screens refresh at the same moments.
// Covering test: test/screens-main.test.ts (shell markup), the behaviour tests (clicks and keys through App).
import { Suspense, useCallback, useEffect } from 'react';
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
import { useNavValue } from './useNavValue';
import { useHiddenScreen } from './useHiddenScreen';
import { useOverlays } from './useOverlays';
import { useRouter } from './useRouter';
import { useShellInfo } from './useShellInfo';
import { useShortcuts } from './useShortcuts';
import { useUndoAsk } from './useUndoAsk';
import { useSizePrefs } from './useZoomKeys';
import { useMenuShown } from './useMenuShown';

/** The shell. Must render inside `StoreCtx` (Root) and the toast provider. */
export function Shell() {
  const { state, today } = useStore();
  const info = useShellInfo();
  const { undoAsk, dialog: undoDialog } = useUndoAsk(info.lastUndo);
  const overlays = useOverlays();
  const prefsV = usePrefsState();
  const { rail } = prefsV;
  useSizePrefs(prefsV);
  const toggleRail = useCallback(() => prefsV.set('nav', rail ? 'full' : 'rail'), [prefsV.set, rail]);
  const onHidden = useHiddenScreen();
  const router = useRouter({
    guard: overlays.guard,
    closeAll: overlays.closeAll,
    today,
    settings: state.settings,
    onHidden,
  });
  const { route, back, go, goBack, help } = router;
  const nav = useNavValue(router, overlays, state);
  useShortcuts({ undo: undoAsk, go, goBack, help, toggleRail, overlays, settings: state.settings });
  const upd = useUpd();
  const [updOpen, setUpdOpen] = useUpdDialog(upd);
  // The title (Settings › Appearance) also shows in the window's title bar.
  const title = appTitle(state.settings);
  useEffect(() => {
    document.title = title;
  }, [title]);
  // Hidden screens (Ρυθμίσεις › Λειτουργίες) leave every menu, with their badges.
  const shown = useMenuShown(state.settings);
  const menu = navMenuOf(route, info.badges, (v, params) => go(v, params), shown, state.settings);
  return (
    <PrefsCtx.Provider value={prefsV}>
      <HelpStepsProvider nav={nav}>
        <MapOpenProvider>
          <FirstStartProvider>
          <ExportProvider>
            <div className={cx('shell', rail && 'is-rail')}>
              <TopBar
                backTo={back.length ? back[back.length - 1].view : undefined}
                goBack={goBack}
                help={help}
                title={title}
                essos={info.essos}
                unitN={info.unitN}
                hm={info.hm}
                clockTip={info.clockTip}
                lastUndo={info.lastUndo}
                onUndo={undoAsk}
                upd={upd}
                onOpenUpdate={() => setUpdOpen(true)}
                onOpenLegend={() => overlays.setOver('legend')}
                onOpenPalette={() => overlays.setOver('palette')}
              />
              <SideNav menu={menu} rail={rail} toggleRail={toggleRail} />
              <main className="main">
                <ScopeBanner />
                <ErrorBoundary key={route.view}>
                  <Suspense fallback={<div className="empty">Φόρτωση…</div>}>
                    <ScreenSlot view={route.view} />
                  </Suspense>
                </ErrorBoundary>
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
          </ExportProvider>
          </FirstStartProvider>
        </MapOpenProvider>
      </HelpStepsProvider>
    </PrefsCtx.Provider>
  );
}
