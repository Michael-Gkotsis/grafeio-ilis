// «Όπως τα έφερε η εφαρμογή» of «ΗΚΑΙ › Στήσιμο › Καταστάσεις»: every state back to the column the app gives by default.
//
// Purpose: `resetPlan` = the new `settings.lists` without the user's column overrides that the tab can change
//   (`lists.typeCols`, `lists.stepCol`, the `col` of an own leave kind) and the lines «Στατιστικό: Στήλη Α → Στήλη Β» for
//   the dialog; null when nothing differs.
// Does NOT: run a command (the screen sends ONE `setSettings`, one undo), touch the own move reasons or own cadre absences
//   (they have no column by default: removing it would take a man out of the strength or out of every column), or the own
//   columns themselves (`hkCols`).
// Owner layer: core/hkai (pure).
// Why: PC.6a left-over (Michael 15/12): one press undoes every change made on this tab.
// Covering test: test/pc6a-state-reset.test.ts.
import type { Settings } from '../model/settings';
import type { ListItem, UserLists } from '../model/lists';
import { hkColLabel } from '../people/hkRows';
import { itemKey } from '../people/ranks';
import { READY_LEAVES } from '../people/readyItems';
import { hkFeeds } from './hkStateFeeds';

/** One state whose column changes. */
export interface ResetLine {
  name: string;
  from: string;
  to: string;
}

/** What the reset does: the new lists, the changed states and the history text. */
export interface ResetPlan {
  lists: UserLists;
  lines: ResetLine[];
  text: string;
}

const where = (col: string, st: Settings): string => (col ? hkColLabel(col, st.lists) : 'πουθενά');

// an own leave kind without its stored column
function plainLeaves(lists: UserLists): UserLists {
  const add = lists.leaveKinds?.add;
  if (!add?.some((x) => x.col !== undefined)) return lists;
  const clean = add.map((x): ListItem => {
    if (x.col === undefined) return x;
    const { col: _col, duty: _d, out: _o, ...rest } = x;
    // a stored copy of a ready kind goes back to the column of the ready one, not to the Κανονικές
    const own = x.ready ? READY_LEAVES.find((r) => itemKey(r.item.name) === itemKey(x.name))?.item.col : undefined;
    return own ? { ...rest, col: own } : rest;
  });
  return { ...lists, leaveKinds: { ...lists.leaveKinds, add: clean } };
}

/**
 * The reset of the columns of the states.
 * @returns null when every state already counts in its default column
 * @see test/pc6a-state-reset.test.ts
 */
export function resetPlan(st: Settings): ResetPlan | null {
  const { typeCols: _t, stepCol: _s, ...rest } = st.lists || {};
  const lists = plainLeaves(rest);
  const after = { ...st, lists };
  const now = hkFeeds(st);
  const back = new Map(hkFeeds(after).map((f) => [f.id, f.col]));
  const lines = now.flatMap((f): ResetLine[] => {
    const to = back.get(f.id);
    const mine = f.edit === 'type' || f.edit === 'step' || f.list === 'leaveKinds';
    return mine && to !== undefined && to !== f.col
      ? [{ name: f.name, from: where(f.col, st), to: where(to, after) }]
      : [];
  });
  return lines.length ? { lists, lines, text: 'στήλες καταστάσεων: όπως τα έφερε η εφαρμογή' } : null;
}
