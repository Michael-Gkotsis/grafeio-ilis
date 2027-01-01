// The route: which screen is open, what it remembers, the «Πίσω» history, and the ways to move.
// Purpose: `useRouter()` returns the route, the back stack and `go` / `goBack` / `help` / `setParams`.
// Does NOT: open dialogs or cards (useOverlays.ts; it only asks to close them when the screen changes), draw the menu
//   or bind keys (useShortcuts.ts).
// Owner layer: renderer/app. Why: navigation rules (memory per screen, unsaved-changes questions, back stack) were
//   mixed into the 150-line Shell.
// Covering test: test/rep-page.test.ts (asks before leaving a form page), test/guide.test.ts (F1 and menu walk).
import { useCallback, useRef, useState } from 'react';
import { FORM_PARAM } from '../../shared/repPage';
import { requestLeave } from '../pending';
import { areaFor, helpRoute } from '../guideTopic';
import type { ISODate } from '../../shared/dates';
import { sameRoute, useRouteMemory, withoutOnce } from './hooks';
import { normalizeRoute } from './normalizeRoute';
import { screenShown } from '../shared/lib/functions';
import { firstShown } from '../shared/lib/shown';
import type { Settings } from '../../core/model/settings';
import { MENU_PAGE, MENU_TAB, NAV_MAIN } from './routes';
import type { Route, RouteParams, ScreenId } from './screenId';

/** How many screens «Πίσω» can go back through. */
const BACK_LIMIT = 30;

interface RouterDeps {
  /** From useOverlays: asks about an unsaved note before it runs the callback. */
  guard: (go: () => void) => void;
  /** From useOverlays: closes every layer and card when the screen changes. */
  closeAll: () => void;
  /** ISODate; a new day clears the remembered params. */
  today: ISODate;
  /** `settings.hide` («Ρυθμίσεις › Λειτουργίες»): a hidden screen does not open. */
  settings: Pick<Settings, 'hide'>;
  /** Called instead of opening a hidden screen (the shell shows a message that can show it again). */
  onHidden: (view: ScreenId, params?: RouteParams) => void;
  /** The screen asked for with the switch of the office (`ScopeValue.startRoute`), else «Σήμερα». */
  initial?: { view: string; params?: Record<string, unknown> };
}

/** Router state and actions. */
export interface RouterState {
  route: Route;
  /** Screens «Πίσω» goes back to, oldest first. */
  back: Route[];
  go(view: ScreenId, params?: RouteParams): void;
  goBack(): void;
  /** F1: «Βοήθεια», on the area of the screen you are looking at. */
  help(): void;
  /** Merges params into the current route (no history entry). */
  setParams(params: RouteParams): void;
}

/** «Σήμερα», or the first shown screen when «Σήμερα» is hidden (main #421), unless the switch asked for a screen. */
function firstRoute(settings: Pick<Settings, 'hide'>, initial: RouterDeps['initial']): Route {
  if (initial && screenShown(settings, initial.view as ScreenId))
    return normalizeRoute({ view: initial.view as ScreenId, params: (initial.params ?? {}) as RouteParams });
  return { view: firstShown(settings, NAV_MAIN), params: {} };
}

/** Route state of the shell. See {@link RouterDeps}. */
export function useRouter({ guard, closeAll, today, settings, onHidden, initial }: RouterDeps): RouterState {
  const [route, setRoute] = useState<Route>(() => firstRoute(settings, initial));
  // The stable callbacks read the latest hidden list through this ref.
  const hid = useRef({ settings, onHidden });
  hid.current = { settings, onHidden };
  const memory = useRouteMemory(route, today);
  const [back, setBack] = useState<Route[]>([]);
  // The callbacks below are stable and read the latest route and back stack through this ref.
  const cur = useRef({ route, back });
  cur.current = { route, back };
  // Moving to another screen: if a card has unsaved changes it asks first (pending.ts).
  const moveTo = useCallback(
    (next: Route, push: boolean, before?: () => void) => {
      const r = cur.current.route;
      const doIt = () => {
        before?.();
        // «Πίσω» never reopens a form-creation page or a one-time window (`ONCE_PARAMS`).
        const shown = r.params[FORM_PARAM] ? { ...r, params: { ...r.params, [FORM_PARAM]: undefined } } : r;
        const kept = { ...shown, params: withoutOnce(shown.params) };
        if (push && !sameRoute(r, next)) setBack((b) => [...b.slice(-(BACK_LIMIT - 1)), kept]);
        setRoute(next);
        closeAll();
        window.scrollTo(0, 0);
      };
      // Leaving a form page («Έντυπα») or a room drawing by the menu row of its own screen asks about changes too.
      const leaves = (k: string) => !!r.params[k] && !next.params[k];
      if (leaves(FORM_PARAM) || leaves('rmDraw') || leaves('wpdraw')) {
        guard(() => requestLeave(doIt));
        return;
      }
      guard(() => {
        if (next.view === r.view) doIt();
        else requestLeave(doIt);
      });
    },
    [guard],
  );
  // From the menu (no params): what you left there. With params (e.g. from «Σήμερα»): only those, so the numbers match.
  const go = useCallback(
    (to: ScreenId, toParams?: RouteParams) => {
      // Old ΗΚΑΙ-tab links (Ctrl+K, buttons) land on «Καταστάσεις» or «Ημερήσια Διαταγή» (normalizeRoute.ts).
      const target = toParams ? normalizeRoute({ view: to, params: toParams }) : undefined;
      const view = target?.view ?? to;
      const params = target?.params;
      if (!screenShown(hid.current.settings, view)) {
        hid.current.onHidden(view, params);
        return;
      }
      const r = cur.current.route;
      let base: RouteParams = view === r.view ? r.params : params ? {} : memory.current[view] || {};
      const tab = MENU_TAB[view],
        page = MENU_PAGE[view];
      if (!params && tab) base = { ...base, [tab]: undefined };
      if (!params && page) base = { ...base, [page]: undefined };
      moveTo({ view, params: { ...base, ...(params || {}) } }, true);
    },
    [moveTo],
  );
  const goBack = useCallback(() => {
    // «Πίσω» skips screens hidden in the meantime (main #421).
    const b = cur.current.back;
    let i = b.length - 1;
    while (i >= 0 && !screenShown(hid.current.settings, b[i].view)) i--;
    if (i < 0) {
      if (b.length) setBack([]);
      return;
    }
    moveTo(b[i], false, () => setBack(b.slice(0, i)));
  }, [moveTo]);
  // Inside «Βοήθεια» you stay where you are.
  const help = useCallback(() => {
    const r = cur.current.route;
    if (r.view !== 'guide') go('guide', helpRoute({ area: areaFor(r.view, r.params, hid.current.settings) }));
  }, [go]);
  const setParams = useCallback(
    (params: RouteParams) => setRoute((r) => normalizeRoute({ view: r.view, params: { ...r.params, ...params } })),
    [],
  );
  return { route, back, go, goBack, help, setParams };
}
