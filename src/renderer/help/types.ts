// The shapes of the «Βοήθεια» texts: a job of the clerk and the area that groups the jobs.
// Purpose: `HelpTask` (one job, step by step) and `HelpArea` (groups of job ids and the reference topics of «Τι σημαίνει»).
// Does NOT: hold a text (areas/*.ts) or decide what shows (view.ts).
// Owner layer: renderer, next to guideText.ts.
// Covering test: test/help-tasks.test.ts.
import type { ScreenId } from '../app/screenId';

/** One job: the page it opens, the functions it needs and its steps. */
export interface HelpTask {
  /** Unique id; the route param `task`. */
  id: string;
  title: string;
  /** Where «Άνοιξε: <label>» goes; a job without it has no button. */
  go?: { view: ScreenId; params?: Record<string, string>; label: string };
  /** Function ids of shared/lib/functions.ts: `a,b` = any of them open, `a+b` = all. Missing = always. */
  needs?: string;
  /** Extra words for the search. */
  keys?: string;
  /** Lines `1. ` = steps, `! ` = warning, any other line = the result (guideText.ts markup). */
  body: string;
}

/** One area of the help. */
export interface HelpArea {
  id: string;
  title: string;
  groups: { title: string; tasks: string[] }[];
  /** Ids of the reference topics (guideText.ts) under «Τι σημαίνει». */
  refs: string[];
}
