// What the side menu is given by the shell: the route, the badge numbers and the rules of the hidden screens and tabs.
// Purpose: `navMenuOf` builds the `NavMenu` (PA.1: with the params of the route, the numbers of the rows of «Καταστάσεις»
//   and `shownTab`), so Shell.tsx stays short.
// Does NOT: read the store or the router itself (the shell passes them) or draw anything.
// Owner layer: renderer/app. Why: Shell.tsx hit the 80-line limit of a function when the group «Καταστάσεις» came.
// Covering test: test/screens-main.test.ts (shell snapshots), test/pa1-menu-group.test.ts.
import type { Settings } from '../../core/model/settings';
import { tabShown } from '../shared/lib/functions';
import type { NavBadges, NavMenu } from './navTypes';
import type { Route, RouteParams, ScreenId } from './screenId';

/**
 * @param route - the current route
 * @param badges - the numbers from `useShellInfo`
 * @param go - the navigation of the router
 * @param shown - `useMenuShown(settings)`
 * @param settings - for the hidden tabs; the requests badge goes with the tab «Αιτήσεις», like its row
 */
export function navMenuOf(
  route: Route,
  badges: NavBadges,
  go: (view: ScreenId, params?: RouteParams) => void,
  shown: (view: ScreenId) => boolean,
  settings: Settings,
): NavMenu {
  return {
    view: route.view,
    params: route.params,
    badges: { ...badges, requests: tabShown(settings, 'records', 'req') ? badges.requests : 0 },
    go,
    shown,
    shownTab: (view, tab) => tabShown(settings, view, tab),
  };
}
