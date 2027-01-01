// A table of records whose rows come from the offices below (`RecDef.offices`): its rows, values and notes.
//
// Purpose: `officePiece` (one table: the joined answer, the order, `x:office`, who each row is, the office of each row),
//   `officeNotes` (what is missing or late, one line each), `eachGroups` (one sheet for each office).
// Does NOT: read a copy (main does) or write a cell. It NEVER puts own numbers in place of an answer that is not there.
// Owner layer: core/reports (pure). Why: the numbers are the ones of the page («Όλη η …»): the same engine, asked for
//   each office. A `p:` or `c:` of another office would name a wrong man of the own office, so such a row has no person:
//   only its `x:` columns are written.
// Screens: the window has no copies, so `recList` / `formRows` give no rows for such a table and no screen shows a number
//   from them; the screens ask main (IPC `repOffices`).
// Covering test: test/rec-offices.test.ts.
import type { ISODate } from '../lib/dates';
import { capsOrd, upper } from '../lib/text';
import { lateSentence } from '../org/unitSum';
import { officeSubject } from '../org/officeWord';
import type { RepCol, XVals } from '../model/reportTypes';
import type { AppState } from '../model/state';
import { sortKeys, sortRows } from '../tableview/ends';
import { runTable } from '../tableview/run';
import type { ColText, TableDef, TRow, When } from '../tableview/types';
import { ANA_MAX } from './anaResolve';
import type { OfficeSeen, OfficeSource } from './officeTypes';
import type { RepGroup } from './groups';
import { ask, colOf, LABEL, markDates, OFFICE, refOf, valuesOf, warnColumn, xKeys, type Asked } from './recCells';
import { recRow, type RecDef } from './recShape';
import { X_KEY, xId } from './xKey';

export interface OfficeInput {
  s: AppState;
  when: When;
  warnings: string[];
  src: OfficeSource;
  rec: RecDef;
  cols: RepCol[];
  /** «name» of the table, for a warning. */
  label: string;
}
export interface OfficeRows {
  n: number;
  who: (string | null)[];
  /** The office of each row. */
  at: string[];
  of: XVals['of'];
}

const NO_ANSWER = ': τα στοιχεία των γραφείων δεν διαβάστηκαν και μένει κενός.';
const officeOf = (key: string): string => key.slice(0, key.indexOf('/'));

/** The columns of the table: what can be asked; a column of one office only stays empty. */
function knownCols(o: OfficeInput): Map<string, ColText | null> {
  const known = new Map<string, ColText | null>();
  for (const c of o.cols) {
    for (const key of xKeys(c)) {
      const id = xId(key);
      if (id === LABEL || id === OFFICE) {
        known.set(id, null);
        continue;
      }
      const col = colOf(o.s, recRow(o.rec.of), id);
      if (typeof col === 'string') warnColumn(o, c, id, col);
      else if (col.local) o.warnings.push('Η στήλη «' + col.name + '» υπάρχει μόνο σε ένα γραφείο. Μένει κενή.');
      else known.set(id, col);
    }
  }
  return known;
}

/** The sorts that can be asked of many offices. */
function sorts(o: OfficeInput): Pick<TableDef, 'sort' | 'then'> {
  const fits = (x: TableDef['sort']): boolean => {
    const col = x && colOf(o.s, recRow(o.rec.of), x.col);
    return !!col && typeof col !== 'string' && !col.local;
  };
  const { sort, then } = o.rec;
  return {
    ...(fits(sort) ? { sort } : {}),
    ...(fits(then) ? { then } : {}),
  };
}

/** The rows of all chosen offices in one order, cut to `n`. */
function askRows(o: OfficeInput, ids: string[]): Asked | null {
  const { period, who, offices } = o.rec;
  const order = sorts(o);
  const by = [order.sort, order.then].flatMap((x) => (x ? [x.col] : []));
  const a = ask(
    (def) => {
      const ids = offices?.ids ? { ids: offices.ids } : {};
      const got = o.src.table({ scope: 'ALL', rows: true, ...ids, def, when: o.when });
      if (!got) return { ok: false, error: '' };
      return got.ok ? { ok: true, rows: got.rows } : got;
    },
    { row: recRow(o.rec.of), period, ...(who ? { who } : {}), ...order },
    [...new Set([...ids, ...by])],
  );
  if (typeof a === 'string') {
    o.warnings.push('Ο πίνακας ' + o.label + (a ? ': ' + a : NO_ANSWER));
    return null;
  }
  // each office came in its own order; the sort of the table holds over all of them
  const keys = sortKeys({ v: 1, row: recRow(o.rec.of), period, cols: a.first, ends: [], ...order });
  const rows = sortRows(a.rows, keys).slice(0, o.rec.n);
  if (rows.length > ANA_MAX)
    o.warnings.push('Ο πίνακας ' + o.label + ' έχει ' + rows.length + ' γραμμές. Μπήκαν οι πρώτες ' + ANA_MAX + '.');
  return { ...a, rows: rows.slice(0, ANA_MAX) };
}

/** Who each row is: only a man of the own office, asked again on the own state; every other row is nobody. */
function whoOf(o: OfficeInput, rows: TRow[]): (string | null)[] {
  const self = o.src.offices.find((x) => x.self)?.id;
  if (!self || !rows.some((r) => officeOf(r.key) === self)) return rows.map(() => null);
  const { period, who } = o.rec;
  const def: TableDef = { v: 1, row: recRow(o.rec.of), period, cols: [], ends: [], ...(who ? { who } : {}) };
  const a = runTable(o.s, def, o.when);
  const refs = new Map((a.ok ? a.rows : []).map((r) => [self + '/' + r.key, refOf(r)]));
  return rows.map((r) => refs.get(r.key) ?? null);
}

/** The columns that are written from the person of the row: empty for the rows of other offices. */
const byPerson = (c: RepCol): boolean => c.f !== 'aa' && c.f !== 'col' && !(xKeys(c).length && c.f !== 'combo');

function noteOwnOnly(o: OfficeInput, rows: TRow[]): void {
  const self = o.src.offices.find((x) => x.self)?.id;
  const names = o.cols.filter(byPerson).map((c) => '«' + (c.h?.trim() || c.f) + '»');
  if (names.length && rows.some((r) => officeOf(r.key) !== self))
    o.warnings.push('Στον πίνακα ' + o.label + ' γράφουν μόνο για το δικό σου γραφείο: ' + names.join(', ') + '.');
}

/** The rows of one table of many offices; no rows (and why) when they cannot be had. */
export function officeRows(o: OfficeInput): OfficeRows {
  // a desk with no copies: nothing is asked, `officeSheets` says why once
  if (o.src.away) return { n: 0, who: [], at: [], of: {} };
  const known = knownCols(o);
  const a = askRows(
    o,
    [...known.keys()].filter((id) => id !== LABEL && id !== OFFICE),
  );
  const rows = a?.rows ?? [];
  const names = new Map(o.src.offices.map((x) => [x.id, upper(x.name)]));
  const of: XVals['of'] = Object.fromEntries(
    [...(a ? known : [])].map(([id, col]) => [
      X_KEY + id,
      {
        ...(col?.date ? { date: true as const } : {}),
        v:
          id === OFFICE
            ? Object.fromEntries(rows.map((r, i) => ['#' + i, names.get(officeOf(r.key)) ?? '']))
            : valuesOf(a!, col, id, (_r, i) => '#' + i),
      },
    ]),
  );
  markDates(of);
  if (a) noteOwnOnly(o, rows);
  return { n: rows.length, who: whoOf(o, rows), at: rows.map((r) => officeOf(r.key)), of };
}

/** The offices a choice means, in the order of the tree. */
export const chosenOffices = (rec: RecDef, offices: OfficeSeen[]): OfficeSeen[] =>
  rec.offices?.ids ? offices.filter((x) => rec.offices!.ids!.includes(x.id)) : offices;

/** One line for each office that is missing or late on the paper of day `d`. */
export function officeNotes(rec: RecDef, offices: OfficeSeen[], d: ISODate, today: ISODate): string[] {
  const gone = (rec.offices?.ids ?? []).filter((id) => !offices.some((x) => x.id === id)).length;
  // a paper of a later day cannot have newer data than today's
  const day = d < today ? d : today;
  return [
    ...chosenOffices(rec, offices).flatMap((x) => {
      if (x.why === 'noPack') return [officeSubject(x.office) + ' δεν έχει στείλει ακόμα πακέτο. Δεν μπήκε.'];
      if (x.why === 'noApp') return [officeSubject(x.office) + ' δεν έχει την εφαρμογή. Δεν μπήκε.'];
      return !x.self && x.at && x.at < day ? [lateSentence(x.office, x.at)] : [];
    }),
    ...(gone === 1 ? ['Ένα γραφείο που είχες διαλέξει δεν υπάρχει πια.'] : []),
    ...(gone > 1 ? [gone + ' γραφεία που είχες διαλέξει δεν υπάρχουν πια.'] : []),
  ];
}

/** One sheet for each chosen office that has rows or has sent data, in the order of the tree. */
export function eachGroups(rec: RecDef, offices: OfficeSeen[], at: ReadonlySet<string>): Omit<RepGroup, 'rows'>[] {
  return chosenOffices(rec, offices)
    .filter((x) => at.has(x.id) || !x.why)
    .map((x) => ({ key: x.id, label: capsOrd(x.name), short: capsOrd(x.name) }));
}
