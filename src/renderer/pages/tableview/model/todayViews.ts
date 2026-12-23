// The list of the views on «Σήμερα» and the one command that changes it.
//
// Purpose: `todayCmd` (one `setSettings`, one undo) and the pure changes of the list: add, remove, change, move.
// Does NOT: decide what is drawn (todayPlan.ts).
// Owner layer: renderer/pages/tableview (pure).
// Covering test: test/tableview-today.test.ts.
import type { TodayView } from '../../../../core/tableview/todayViews';
import type { Command } from '../../../../shared/commands';

/** The command that stores the new list. */
export const todayCmd = (list: TodayView[], text: string): Command => ({
  t: 'setSettings',
  settings: { todayViews: list },
  text,
});

export const withoutView = (list: TodayView[], id: string): TodayView[] => list.filter((v) => v.id !== id);

export const changedView = (list: TodayView[], id: string, patch: { show?: TodayView['show']; wide?: boolean }) =>
  list.map((v): TodayView => {
    if (v.id !== id) return v;
    const wide = patch.wide ?? !!v.wide;
    return { id, show: patch.show ?? v.show, ...(wide && { wide: true }) };
  });

/** The list with the places of two views changed; unchanged when one is not in it. */
export function swappedViews(list: TodayView[], id: string, other: string): TodayView[] {
  const at = list.findIndex((v) => v.id === id);
  const to = list.findIndex((v) => v.id === other);
  if (at < 0 || to < 0) return list;
  const next = list.slice();
  [next[at], next[to]] = [next[to], next[at]];
  return next;
}

/** What the window «Προβολές στο Σήμερα» knows. */
export interface Picked {
  /** How each ticked view is shown; a view that is not ticked is not here. */
  picks: Readonly<Record<string, TodayView['show']>>;
  /** Ids of all views of this office, also the ones that cannot be offered. */
  listed: ReadonlySet<string>;
  /** The views offered. */
  offered: readonly { id: string; byDay: boolean }[];
}

/**
 * The list the window stores. The order and width of the views already there stay; a view that cannot be offered stays
 * (its card says why); a view that is gone goes. A new table of days takes the whole width (its columns need it).
 */
export function pickedList(chosen: readonly TodayView[], x: Picked): TodayView[] {
  const can = new Set(x.offered.map((v) => v.id));
  const kept = chosen.flatMap((v): TodayView[] => {
    if (!x.listed.has(v.id)) return [];
    if (!can.has(v.id)) return [v];
    const show = x.picks[v.id];
    return show ? [{ ...v, show }] : [];
  });
  const added = x.offered.flatMap((v): TodayView[] => {
    const show = x.picks[v.id];
    if (!show || chosen.some((c) => c.id === v.id)) return [];
    return [{ id: v.id, show, ...(v.byDay && show === 'table' && { wide: true as const }) }];
  });
  return [...kept, ...added];
}
