// Έντυπα › form page, «Από ποια γραφεία» of a table of records: who sees it, the changes of the choice and its words.
//
// Purpose: `ticked` / `isAll` / `toggle` / `choose` (the choice of
//   offices), `withOffices` (`rec` with or without it), `withOfficeCol` (the column «Γραφείο» the app puts and takes
//   back), `officeSay`, `cameWords`, `rowNames`, `storedSay`.
// Does NOT: ask main for the numbers (useOfficeRows.ts) or draw (ui/steps/RecOffices.tsx).
// Owner layer: renderer/pages/reports (pure). Why: a list with no choice must stay `v: 1`, the shape of before.
// Covering test: test/rec-offices-screen.test.ts.
import type { BuildCol } from '../../../../core/model/reportTypes';
import type { OrgFile } from '../../../../core/org';
import type { RecDef, RecOffices } from '../../../../core/reports/recTypes';
import { X_KEY } from '../../../../core/reports/xKey';
import { countWords, type RecordOf, theMany } from '../../../../core/tableview/things/words';
import { addDays, dmy, type ISODate } from '../../../../core/lib/dates';
import type { RepOffice } from '../../../../shared/ipc/repOffices';

/** True when every office of the tree is taken, also the later ones. */
export const isAll = (x: RecOffices | undefined): boolean => !!x && !x.ids;

/** The ids of the ticked offices; with no choice only the own one. */
export function ticked(x: RecOffices | undefined, all: readonly RepOffice[]): Set<string> {
  if (!x) return new Set(all.filter((o) => o.self).map((o) => o.id));
  return new Set(x.ids ?? all.map((o) => o.id));
}

/**
 * The choice of a set of ticked offices: nothing when it is the own office alone, «all» when every office is ticked.
 * @param each - one sheet for each office, kept while there is a choice
 */
export function choose(ids: ReadonlySet<string>, all: readonly RepOffice[], each?: boolean): RecOffices | undefined {
  const self = all.find((o) => o.self);
  if (self && ids.size === 1 && ids.has(self.id)) return undefined;
  const every = all.length > 0 && all.every((o) => ids.has(o.id));
  // why: a stored id of an office that is gone leaves with the next tick
  const kept = all.filter((o) => ids.has(o.id)).map((o) => o.id);
  return { ...(every ? {} : { ids: kept }), ...(each ? { each: true as const } : {}) };
}

/** The choice after the tick of one office. */
export function toggle(x: RecOffices | undefined, all: readonly RepOffice[], id: string): RecOffices | undefined {
  const ids = ticked(x, all);
  if (!ids.delete(id)) ids.add(id);
  return choose(ids, all, x?.each);
}

/** `rec` with the choice, or without one (`v: 1`, as before). */
export function withOffices(rec: RecDef, offices: RecOffices | undefined): RecDef {
  const { offices: _o, v: _v, ...rest } = rec;
  return offices ? { ...rest, v: 2, offices } : { ...rest, v: 1 };
}

const OFFICE = X_KEY + 'office';
const HEAD = 'ΓΡΑΦΕΙΟ';

/** True when the column «Γραφείο» at `i` is still as the app put it: same place, same heading, nothing set. */
const appPut = (cols: BuildCol[], c: BuildCol, i: number): boolean =>
  c.f === OFFICE && c.h === HEAD && !c.o && i === (cols[0]?.f === 'aa' ? 1 : 0);

const joined = (x: RecOffices | undefined): boolean => !!x && !x.each;

/**
 * The columns after the choice changed from `was` to `next`: one table of many offices gets «Γραφείο» after Α/Α; without
 * it the column the app put goes away. The same array when nothing changes.
 */
export function withOfficeCol(cols: BuildCol[], was?: RecOffices, next?: RecOffices): BuildCol[] {
  if (joined(was) === joined(next)) return cols;
  if (!joined(next)) {
    const i = cols.findIndex((c, j) => appPut(cols, c, j));
    return i < 0 ? cols : cols.filter((_, j) => j !== i);
  }
  if (cols.some((c) => c.f === OFFICE)) return cols;
  const at = cols[0]?.f === 'aa' ? 1 : 0;
  return [...cols.slice(0, at), { f: OFFICE, h: HEAD, w: 'auto' }, ...cols.slice(at)];
}

/** «Τα οχήματα από 3 γραφεία.» and «Μπαίνουν 9 οχήματα», both with no full stop: the chosen offices that have data. */
export function officeSay(of: RecordOf, x: RecOffices, all: readonly RepOffice[]): string {
  const ids = ticked(x, all);
  const n = all.filter((o) => ids.has(o.id) && !o.why).length;
  return theMany(of) + ' από ' + n + (n === 1 ? ' γραφείο' : ' γραφεία');
}

const NO_DATA = { noPack: 'δεν έχει στείλει στοιχεία', noApp: 'δεν έχει την εφαρμογή' } as const;

// why: the hour matters only for data of today or yesterday
function sinceWords(at: ISODate, time: string | undefined, today: ISODate): string {
  const near = at === today ? 'σήμερα' : at === addDays(today, -1) ? 'χθες' : '';
  if (!near) return dmy(at).slice(0, 5);
  return time ? near + ' ' + time : near;
}

/** The words at the right of an office: how many rows, how new its data are, or why it has none. */
export function cameWords(of: RecordOf, o: RepOffice, today: ISODate): string {
  if (o.why) return NO_DATA[o.why];
  if (o.self || !o.at) return countWords(of, o.n);
  return o.n + ' · στοιχεία από ' + sinceWords(o.at, o.time, today);
}

/** The rows as the list of the paper pane names them: «ΟΝΟΜΑ · Γραφείο». */
export const rowNames = (rows: readonly { name: string; office: string }[]): string[] =>
  rows.map((r) => r.name + ' · ' + r.office);

/** The stored choice in words, for a computer that cannot change it. */
export function storedSay(x: RecOffices, org: OrgFile | null): string {
  if (!x.ids) return 'Οι γραμμές βγαίνουν από όλα τα γραφεία.';
  const known = new Map(
    org ? [org.self, ...org.children, ...(org.below ?? [])].map((o) => [o.id, o.name || 'το δικό μου γραφείο']) : [],
  );
  const names = x.ids.map((id) => known.get(id));
  const n = x.ids.length;
  const list = names.every(Boolean) ? ': ' + names.join(', ') : ': ' + n + (n === 1 ? ' γραφείο' : ' γραφεία');
  return 'Οι γραμμές βγαίνουν από τα γραφεία που είχαν διαλεχτεί' + (n ? list : ': κανένα') + '.';
}
