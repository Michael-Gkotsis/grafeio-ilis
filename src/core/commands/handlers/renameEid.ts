// Handler of `renameEid`: renames a specialty («Ειδικότητα») everywhere it is used.
//
// Purpose: `handleRenameEid` renames the item in the list `eids` and on every soldier and cadre member who has it, in
//   the filters of the «Έντυπα» (and of their extra tables) and in the saved lists of the strength sheet.
// Does NOT: rename other lists (`renameSub` in unitMoves.ts renames a «Λόχος / Ίλη»).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: check Π6 (25/11): a specialty written wrong could only be hidden and written again, and then every person and
//   every form filter kept the old name.
// Covering test: test/elegxos-2611-p6-eid-rename.test.ts.
import type { RepPick } from '../../model/reportTypes';
import type { AppState } from '../../model/state';
import { eidsOf, withEids } from '../../reports/ownConds';
import { itemKey, itemName, listRows } from '../../people/ranks';
import type { CommandOf, Result } from '../types';

/** The filter of one form table with the specialty renamed; the same object when nothing changes. */
function renamePick(p: RepPick, key: string, to: string): RepPick {
  if (!p) return p;
  let q = p;
  const eids = eidsOf(p);
  if (eids?.some((x) => itemKey(x) === key))
    q = withEids(
      q,
      eids.map((x) => (itemKey(x) === key ? to : x)),
    );
  // an «eid:<key>» filter is not in the RosterFilter type, but main writes it the same way (kept as main does)
  if (p.from === 'eid:' + key) q = { ...q, from: ('eid:' + itemKey(to)) as RepPick['from'] };
  return q;
}

/** The forms and the saved lists of the strength sheet with the specialty renamed in their filters. */
function renameInSettings(s: AppState, key: string, to: string): Pick<AppState['settings'], 'reports' | 'views'> {
  const reports = s.settings.reports?.map((r) => {
    const pick = renamePick(r.pick, key, to);
    const more = r.more?.map((t) => {
      const q = renamePick(t.pick, key, to);
      return q === t.pick ? t : { ...t, pick: q };
    });
    const sameMore = !more || more.every((t, i) => t === r.more?.[i]);
    return pick === r.pick && sameMore ? r : { ...r, pick, ...(more ? { more } : {}) };
  });
  const views = s.settings.views?.map((v) => (v.filter === 'eid:' + key ? { ...v, filter: 'eid:' + itemKey(to) } : v));
  return { ...(reports ? { reports } : {}), ...(views ? { views } : {}) };
}

/** «άλλαξε σε 2 άτομα και 1 στέλεχος», or empty when nobody had it. */
function countText(people: number, cadre: number): string {
  const parts = [
    people && people + (people === 1 ? ' άτομο' : ' άτομα'),
    cadre && cadre + (cadre === 1 ? ' στέλεχος' : ' στελέχη'),
  ].filter(Boolean);
  return parts.length ? ' (άλλαξε σε ' + parts.join(' και ') + ')' : '';
}

/**
 * Handler of the command `renameEid`. Throws (with the Greek message the screen shows) on an empty name, a comma or
 * quote (Excel splits list values on them), or a name the list already has.
 */
export function handleRenameEid(s: AppState, c: CommandOf<'renameEid'>): Result {
  const to = itemName(c.to, 'eids');
  const key = itemKey(c.from);
  if (!to) throw new Error('Γράψε το νέο όνομα');
  if (/[,"]/.test(to))
    throw new Error('Χωρίς κόμμα ή εισαγωγικά: το Excel τα χρησιμοποιεί για να χωρίζει τις τιμές της λίστας.');
  if (itemKey(to) !== key && listRows(s.settings.lists, 'eids').some((r) => itemKey(r.name) === itemKey(to)))
    throw new Error('Υπάρχει ήδη «' + to + '» στη λίστα');
  const u = s.settings.lists?.eids || {};
  const eids = {
    ...u,
    add: (u.add || []).map((x) => (itemKey(x.name) === key ? { ...x, name: to } : x)),
    ...(u.hide ? { hide: u.hide.map((x) => (itemKey(x) === key ? to : x)) } : {}),
  };
  const lists = { ...(s.settings.lists || {}), eids };
  const has = (eid?: string) => !!eid && itemKey(eid) === key;
  const nPeople = s.people.filter((p) => has(p.eid)).length;
  const nCadre = s.cadreList.filter((x) => has(x.eid)).length;
  const people = s.people.map((p) => (has(p.eid) ? { ...p, eid: to } : p));
  const cadreList = s.cadreList.map((x) => (has(x.eid) ? { ...x, eid: to } : x));
  const settings = { ...s.settings, lists, ...renameInSettings(s, key, to) };
  return {
    state: { ...s, people, cadreList, settings },
    text: 'Ειδικότητες: «' + c.from + '» → «' + to + '»' + countText(nPeople, nCadre),
    files: [],
  };
}
