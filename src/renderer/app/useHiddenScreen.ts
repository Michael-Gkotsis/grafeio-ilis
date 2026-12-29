// What happens when something asks to open a closed screen («Ρυθμίσεις › Λειτουργίες»).
// Purpose: `useHiddenScreen()` returns the callback the router calls instead of opening a hidden screen. In the own
//   office nothing happens and no message shows (a key, an old link: the app stays where it is); in the view of another
//   office a message says that the screen does not show there. From a page of the own office (or the total of «Σήμερα»)
//   a screen of the own office opens there instead: the switch goes back to it.
// Does NOT: decide what is hidden (shared/lib/shown.ts) or move to the screen (useRouter.ts).
// Owner layer: renderer/app. Why: a closed function is not named (@decision Michael 23/12).
// Covering test: test/closed-palette.test.ts, test/higher-office-start.test.ts.
import { useCallback, useRef, type MutableRefObject } from 'react';
import { screenShown } from '../shared/lib/functions';
import { useScope } from '../shared/model';
import { useToast } from '../ui';
import { screenName } from './routes';
import { pageScope } from './scopeModel';
import type { RouteParams, ScreenId } from './screenId';

/** The router's `onHidden`: stable. `view` = the screen shown now. */
export function useHiddenScreen(view: MutableRefObject<ScreenId>): (to: ScreenId, params?: RouteParams) => void {
  const toast = useToast();
  const scope = useScope();
  const latest = useRef({ toast, scope });
  latest.current = { toast, scope };
  return useCallback((to: ScreenId, params?: RouteParams) => {
    const { scope: now } = latest.current;
    // the own office does nothing: a closed function is not named
    if (now.office === null && now.all === null) return;
    const own = now.own?.state.settings;
    if (own && pageScope(view.current, now) !== 'chosen' && screenShown(own, to))
      return now.setScope(null, { view: to, params });
    // a child office shows only a few screens: nothing to switch on, the own office has them
    latest.current.toast({ text: 'Η οθόνη «' + screenName(to) + '» δεν φαίνεται όταν βλέπεις άλλο γραφείο.' });
  }, []);
}
