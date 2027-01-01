// The stored layout of «Σήμερα» (`Settings.todayPage`): which widgets the page draws, in what order and size.
//
// Purpose: types only.
// Does NOT: read (core/today/readPage.ts), say which widgets exist (renderer/shared/lib/todayWidgets.ts) or draw.
// Owner layer: core/model. Why: `Settings` may not import from the renderer.
// Covering test: test/today-layout.test.ts.

/** Width of a widget: a quarter (a number only), half or the full row. */
export type WidgetSize = 's' | 'm' | 'l';

/** One widget of the page. */
export interface TodayWidget {
  /** An id of `WIDGETS`, or `view:<id of a view of «Αναλύσεις»>`. */
  id: string;
  size?: WidgetSize;
  /** Ordered tile keys, only for `do` and `now`; missing = the tiles of the page with no layout. */
  tiles?: string[];
}

/** The stored page; missing = the page the app always had. */
export interface TodayPage {
  w: TodayWidget[];
  /** Job kinds (`JOB_KINDS`) that the list of jobs leaves out. */
  offJobs?: string[];
}
