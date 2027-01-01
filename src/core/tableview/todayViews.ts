// The views chosen for «Σήμερα»: the stored list and its reader.
//
// Purpose: `readTodayViews` (never throws), `TODAY_MAX` (the most cards), `withoutView` and `changedView`.
// Does NOT: decide which views still exist (renderer/pages/tableview/model/todayPlan.ts) or save anything.
// Owner layer: core/tableview (pure).
// Why: `Settings.todayViews` may hold what a newer version or a broken file wrote; the screen must still open.
// Covering test: test/tableview-today.test.ts.
import type { TodayView } from '../model/tableView';

export type { TodayView } from '../model/tableView';

/** The most views on «Σήμερα». */
export const TODAY_MAX = 6;

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/** The stored list; junk, repeats and everything past `TODAY_MAX` are dropped. */
export function readTodayViews(x: unknown): TodayView[] {
  if (!Array.isArray(x)) return [];
  return x.reduce<TodayView[]>((list, v) => {
    if (list.length >= TODAY_MAX || !isObj(v) || typeof v.id !== 'string' || !v.id) return list;
    if (list.some((o) => o.id === v.id)) return list;
    list.push({ id: v.id, show: v.show === 'chart' ? 'chart' : 'table', ...(v.wide === true && { wide: true }) });
    return list;
  }, []);
}

export const withoutView = (list: TodayView[], id: string): TodayView[] => list.filter((v) => v.id !== id);

export const changedView = (list: TodayView[], id: string, patch: { show?: TodayView['show']; wide?: boolean }) =>
  list.map((v): TodayView => {
    if (v.id !== id) return v;
    const wide = patch.wide ?? !!v.wide;
    return { id, show: patch.show ?? v.show, ...(wide && { wide: true }) };
  });
