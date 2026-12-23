// Changing the ΗΚΑΙ column of an app state from the page «Στήσιμο › Καταστάσεις»: the choices and the new lists.
//
// Purpose: `feedChoices` (the columns a state can take) and `withFeedCol` (the new `settings.lists` and the history text),
//   with the same stored shapes the list editor and the card «Στήλη ΗΚΑΙ ανά κατάσταση» write (`lists.typeCols`,
//   `lists.stepCol`, the `col` of an own item of `leaveKinds` / `moveWhys` / `cadreAbs`).
// Does NOT: run a command (the screen sends ONE `setSettings`, one undo), add a new stored field, or change a state that
//   is fixed (`HkFeed.edit` null).
// Owner layer: core/hkai (pure: no fs, no Electron, no React).
// Why: PC.6a (Michael 15/12): the page moves nothing into a new place of the data; it only offers the old choices there.
// Covering test: test/pc6a-hk-states.test.ts.
import { kolColsOf } from '../model/kol';
import type { ListItem, UserLists } from '../model/lists';
import { TYPES } from '../model/status';
import { HK } from '../model/unit';
import { hkColLabel, typeHkChoices } from '../people/hkRows';
import { LEAVE_NO_COL, leaveColOpts, moveColOpts } from '../people/kinds';
import { itemKey } from '../people/ranks';
import { readyFor } from '../people/readyItems';
import { type HkFeed, stateColKeys } from './hkStateFeeds';
import type { Settings } from '../model/settings';

/** The columns a state can take, as [key, label]; empty for a fixed state. */
export function feedChoices(f: HkFeed, st: Settings): [string, string][] {
  const lists = st.lists;
  if (f.edit === 'type' && f.type) return typeHkChoices(f.type, lists);
  if (f.edit === 'step') return [['', 'Πουθενά'], ...kolColsOf(lists)];
  if (f.edit !== 'item') return [];
  if (f.list === 'leaveKinds') return leaveColOpts(lists);
  if (f.list === 'moveWhys') return moveColOpts(lists, HK());
  return stateColKeys(st).map((k) => [k, hkColLabel(k, lists)] as [string, string]);
}

/** The states the user can put in column `key` (not there already, and the column is one of their choices). */
export const feedsFor = (feeds: HkFeed[], key: string, st: Settings): HkFeed[] =>
  feeds.filter((f) => f.edit && f.col !== key && feedChoices(f, st).some(([k]) => k === key));

// one own item gets a new `col`; a ready item that is not stored yet (ΣΧΟΛΕΙΟ) is stored with it
function withItemCol(lists: UserLists, f: HkFeed, col: string): UserLists {
  const id = f.list!;
  const u = lists[id] || {};
  const add = [...(u.add || [])];
  const i = add.findIndex((x) => itemKey(x.name) === itemKey(f.item || ''));
  const ready = readyFor(id, { border: true }).find((x) => itemKey(x.name) === itemKey(f.item || ''));
  const base: ListItem = i >= 0 ? add[i] : { ...ready, name: f.item || '' };
  const item: ListItem = { ...base, col };
  // «Μπαίνει σε υπηρεσίες» / «Βγαίνει έξοδο» hold only for «Πουθενά» (the same rule as the list editor)
  if (id === 'leaveKinds' && col !== LEAVE_NO_COL) {
    delete item.duty;
    delete item.out;
  }
  if (i >= 0) add[i] = item;
  else add.push(item);
  return { ...lists, [id]: { ...u, add } };
}

/**
 * The lists after the state `f` counts in column `col` ('' for ΣΤΕΠ = nowhere), with the text of the history line. A choice
 * equal to the default of a base status removes the stored one.
 * @returns undefined for a state that cannot be changed
 */
export function withFeedCol(st: Settings, f: HkFeed, col: string): { lists: UserLists; text: string } | undefined {
  const lists: UserLists = st.lists || {};
  const label = feedChoices(f, st).find(([k]) => k === col)?.[1] || (col ? hkColLabel(col, lists) : 'πουθενά');
  const text = 'στήλη «' + f.name + '»: ' + label + ' (' + HK() + ')';
  if (f.edit === 'type' && f.type) {
    const typeCols = { ...(lists.typeCols || {}) };
    if (!col || col === TYPES[f.type].hkai) delete typeCols[f.type];
    else typeCols[f.type] = col;
    const next: UserLists = { ...lists, typeCols };
    if (!Object.keys(typeCols).length) delete next.typeCols;
    return { lists: next, text };
  }
  if (f.edit === 'step') {
    const next: UserLists = { ...lists, stepCol: col };
    if (!col) delete next.stepCol;
    return { lists: next, text };
  }
  return f.edit === 'item' ? { lists: withItemCol(lists, f, col), text } : undefined;
}
