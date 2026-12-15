// The shapes the side menu reads: the badge numbers and what a menu entry needs from the shell.
// Purpose: `NavBadges` and `NavMenu`, shared by SideNav.tsx and StatusNavGroup.tsx (split out so the two do not import each other).
// Does NOT: draw anything or hold state.
// Owner layer: renderer/app. Why: PA.1 added the group «Καταστάσεις» in its own file; a type import both ways would be a cycle.
// Covering test: test/shell-nav.test.ts, test/pa1-menu-group.test.ts.
import type { RouteParams } from '../shared/model/route';
import type { ScreenId } from './screenId';

/** Numbers shown on menu entries. */
export interface NavBadges {
  /** Empty guard posts tomorrow. */
  guard: number;
  /** Requests waiting for an answer (shown on «Καταστάσεις», where the «Αιτήσεις» tab lives). */
  requests: number;
  /** Note reminders that are due. */
  notes: number;
  /** The number of each row of the group «Καταστάσεις» by `NavSub.key` (`statusCounts`); missing = none. */
  kinds?: Readonly<Record<string, number>>;
}

/** What a menu entry needs from the shell. */
export interface NavMenu {
  view: ScreenId;
  badges: NavBadges;
  /** Params of the current route: the row of a page of `records` is active by its `stTab`. */
  params?: RouteParams;
  go: (view: ScreenId, params?: RouteParams) => void;
  /** False for a screen hidden in «Ρυθμίσεις › Οθόνες και καρτέλες»: it leaves every menu. Missing: all show. */
  shown?: (view: ScreenId) => boolean;
  /** False for a tab hidden there: its row leaves the group «Καταστάσεις». Missing: all show. */
  shownTab?: (view: ScreenId, tab: string) => boolean;
}
