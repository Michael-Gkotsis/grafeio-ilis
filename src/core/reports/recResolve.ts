// The tables of records and the `x:` columns of a form of «Έντυπα»: their values for the day of the paper.
//
// Purpose: `resolveRec(s, r, d, clock)` gives the form with every table that has `rec` turned into its rows (who is each
//   row: `who`) and every `x:` column with its values (`ColOpts.xv`, made for this paper and never stored). For the first
//   table of records it also gives the row numbers (`ids`). A form with neither comes back as the same object.
// Does NOT: count anything (the engine of «Αναλύσεις», `runTable`, does), write an Excel (main/reports.ts) or change the
//   stored form.
// Owner layer: core/reports (pure); imports core/tableview. Why: one catalogue feeds the page and the paper, so a new
//   column or thing works on a form with no code here.
// Covering test: test/rec-forms.test.ts.
import type { ISODate } from '../lib/dates';
import type { ColOpts, RepCol, RepPick, RepTable, Report, XVals } from '../model/reportTypes';
import type { AppState } from '../model/state';
import { readDef } from '../tableview/readDef';
import { runTable } from '../tableview/run';
import { thingOfId } from '../tableview/things/catalogue';
import type { ColText, PeriodSpec, When } from '../tableview/types';
import { ANA_MAX } from './anaResolve';
import { moreRows, tableDay } from './builder';
import { rowsOf } from './candidates';
import type { Row } from './rowTypes';
import {
  ask,
  colOf,
  LABEL,
  markDates,
  OFFICE,
  refOf,
  valuesOf,
  warnColumn,
  xKeys,
  type Asked,
  type Run,
} from './recCells';
import { eachGroups, officeNotes, officeRows } from './recOffices';
import type { RepGroup } from './groups';
import { DESK_LINE, type OfficeSource } from './officeTypes';
import { readRec, recRow, type RecDef } from './recShape';
import { X_TWINS } from './xCovered';
import { X_KEY, xId, xSides } from './xKey';

/** What `resolveRec` gives: the form, the rows of its first table (null = as the caller had them) and the warnings. */
export interface RecResolved {
  r: Report;
  ids: number[] | null;
  warnings: string[];
  /** Set when a table of the form takes its rows from offices. */
  offices?: OfficeSheets;
}
/**
 * How the sheets follow the offices. `groups` = one sheet for each (null = one joined table; the form is then not split
 * by room, platoon or Σ.Ι.). `of[i]` = the office of each row of table i (0 = the first); null = the same on every sheet.
 */
export interface OfficeSheets {
  groups: Omit<RepGroup, 'rows'>[] | null;
  of: (string[] | null)[];
}
/** A table of many offices with no answer: never the own numbers in their place. */
const NOBODY_ANSWERS: OfficeSource = { offices: [], table: () => null };
type Table = Pick<RepTable, 'kind' | 'cols' | 'pick' | 'tday' | 'who' | 'src' | 'rec' | 'ana' | 'hk' | 'title'>;
interface Paper {
  s: AppState;
  when: When;
  warnings: string[];
  src?: OfficeSource;
}

const own =
  (p: Paper): Run =>
  (def) =>
    runTable(p.s, def, p.when);
const hasRec = (t: Table): boolean => t.kind === 'blank' && t.rec !== undefined && !t.ana && !t.hk;
const hasX = (t: Table): boolean => t.cols.some((c) => xKeys(c).length > 0);

const withXv = (c: RepCol, xv: XVals | undefined): RepCol => {
  const { vals: _typed, ...o } = c.o ?? {};
  return { ...c, o: { ...o, ...(xv ? { xv } : {}) } };
};

interface Piece {
  cols: RepCol[];
  pick: RepPick;
  who: (string | null)[];
  src: undefined;
  n: number;
  /** The office of each row, for a table of many offices. */
  at?: string[];
}
const piece = (t: Table, n: number, who: (string | null)[], of: XVals['of']): Piece => ({
  n,
  pick: { ...t.pick, mode: 'all', n },
  who,
  src: undefined,
  cols: t.cols.map((c) => (c.f === 'aa' ? c : withXv(c, { rec: true, of }))),
});
/** True for a table of records whose rows come from offices (never counted in the window: it has no copies). */
export const hasOffices = (t: Pick<RepTable, 'rec'>): boolean => !!readRec(t.rec)?.offices;

/** The rows of a table of records and the values of its `x:` columns. */
function recPiece(p: Paper, t: Table, name: string): Piece {
  const label = '«' + name + '»';
  const rec = readRec(t.rec);
  if (!rec) p.warnings.push('Ο πίνακας ' + label + ' δεν διαβάστηκε και μένει κενός.');
  if (rec?.offices) {
    const src = p.src ?? NOBODY_ANSWERS;
    const got = officeRows({ ...p, src, rec, cols: t.cols, label });
    return { ...piece(t, got.n, got.who, got.of), at: got.at };
  }
  const known = new Map<string, ColText | null>();
  for (const c of rec ? t.cols : []) {
    for (const key of xKeys(c)) {
      const id = xId(key);
      const col = id === LABEL ? null : colOf(p.s, recRow(rec!.of), id);
      if (id === OFFICE) warnColumn(p, c, id, 'unfit');
      else if (typeof col === 'string') warnColumn(p, c, id, col);
      else known.set(id, col);
    }
  }
  const a = rec
    ? askRec(
        p,
        rec,
        [...known.keys()].filter((id) => id !== LABEL),
        label,
      )
    : null;
  const rows = a?.rows ?? [];
  const of: XVals['of'] = Object.fromEntries(
    [...(a ? known : [])].map(([id, col]) => [
      X_KEY + id,
      { ...(col?.date ? { date: true as const } : {}), v: valuesOf(a!, col, id, (_r, i) => '#' + i) },
    ]),
  );
  markDates(of);
  return piece(t, rows.length, rows.map(refOf), of);
}

function askRec(p: Paper, rec: RecDef, ids: string[], label: string): Asked | null {
  const { of, n, v: _v, offices: _o, ...part } = rec;
  // why: the engine sorts only by a column it is asked for, also when the paper does not show it
  const by = [rec.sort, rec.then].flatMap((x) =>
    x && typeof colOf(p.s, recRow(of), x.col) !== 'string' ? [x.col] : [],
  );
  const a = ask(own(p), { ...part, row: recRow(of) }, [...new Set([...ids, ...by])]);
  if (typeof a === 'string') {
    p.warnings.push('Ο πίνακας ' + label + ': ' + a);
    return null;
  }
  const rows = a.rows.slice(0, n);
  if (rows.length > ANA_MAX)
    p.warnings.push('Ο πίνακας ' + label + ' έχει ' + rows.length + ' γραμμές. Μπήκαν οι πρώτες ' + ANA_MAX + '.');
  return { ...a, rows: rows.slice(0, ANA_MAX) };
}

/** The names of the rows a table of records has on the paper of day `d`, in the order of the paper. */
export function recList(s: AppState, t: Pick<RepTable, 'rec' | 'tday' | 'pick'>, d: ISODate, clock: When): string[] {
  if (hasOffices(t)) return [];
  const table: Table = { ...t, kind: 'blank', cols: [{ c: 0, f: X_KEY + LABEL, h: '' }] };
  const made = recPiece({ s, warnings: [], when: { ...clock, paper: tableDay(s, t.tday, d) } }, table, '');
  const names = made.cols[0].o?.xv?.of[X_KEY + LABEL]?.v ?? {};
  return Array.from({ length: made.n }, (_, i) => String(names['#' + i] ?? '—'));
}

const indexRows = (n: number): Row[] => Array.from({ length: n }, (_, i) => ({ id: i }) as Row);

/**
 * `rowsOf` for a screen: a table of records has one row for each record of the day (its ids are only places; the
 * export makes its own rows), any other form what `rowsOf` gives.
 */
export function formRows(s: AppState, r: Report, d: ISODate, clock: When = { today: d, now: 0 }): Row[] {
  return hasRec(r) ? indexRows(recList(s, r, d, clock).length) : rowsOf(s, r, d);
}

/** `moreRows` for a screen, with the tables of records counted as `formRows` counts them. */
export function formMoreRows(s: AppState, r: Pick<Report, 'more'>, d: ISODate, clock: When = { today: d, now: 0 }) {
  const rows = moreRows(s, r, d);
  return (r.more || []).map((t, i) => (hasRec(t) ? indexRows(recList(s, t, d, clock).length) : rows[i]));
}

const periodOfCol = (o?: ColOpts): PeriodSpec => {
  const read = o?.per ? readDef({ v: 1, row: { by: 'person' }, period: o.per, cols: [] }) : null;
  return read?.ok ? read.def.period : { k: 'month' };
};

// in a list with both, the column of the soldiers also takes the same fact of the cadre (X_TWINS)
function twinOf(p: Paper, sides: string[], side: string, id: string, key: string) {
  const twin = side === 'soldier' && sides.includes('cadre') ? X_TWINS[id] : undefined;
  const col = twin ? colOf(p.s, recRow('cadre'), twin) : 'gone';
  return twin && typeof col !== 'string' ? [{ side: 'cadre' as const, id: twin, key, col: col as ColText | null }] : [];
}

/** The `x:` columns of a list of people: one question for each period and side (soldiers, cadre). */
function listCols(p: Paper, t: Table): RepCol[] {
  const sides = xSides(t.kind);
  const plan = t.cols.map((c) => {
    const period = periodOfCol(c.o);
    const parts = xKeys(c).flatMap((key) => {
      const id = xId(key);
      if (id === LABEL) return sides.map((side) => ({ side, id, key, col: null as ColText | null }));
      const side = thingOfId(id) === 'cadre' ? ('cadre' as const) : ('soldier' as const);
      const col = sides.includes(side) ? colOf(p.s, recRow(side), id) : 'unfit';
      if (typeof col !== 'string')
        return [{ side, id, key, col: col as ColText | null }, ...twinOf(p, sides, side, id, key)];
      warnColumn(p, c, id, col);
      return [];
    });
    return { c, period, parts, group: (side: string) => side + JSON.stringify(period) };
  });
  const asked = new Map<string, { side: 'soldier' | 'cadre'; period: PeriodSpec; ids: Set<string> }>();
  for (const { period, parts, group } of plan) {
    for (const x of parts) {
      const g = asked.get(group(x.side)) ?? { side: x.side, period, ids: new Set<string>() };
      if (x.col) g.ids.add(x.id);
      asked.set(group(x.side), g);
    }
  }
  const got = new Map(
    [...asked].map(([key, g]) => {
      const a = ask(own(p), { row: recRow(g.side), period: g.period }, [...g.ids]);
      if (typeof a === 'string') p.warnings.push(a);
      return [key, typeof a === 'string' ? null : a];
    }),
  );
  return plan.map(({ c, parts, group }) => {
    if (!xKeys(c).length) return c;
    const of: XVals['of'] = {};
    for (const x of parts) {
      const a = got.get(group(x.side));
      if (!a) continue;
      of[x.key] = { v: { ...of[x.key]?.v, ...valuesOf(a, x.col, x.id, refOf) } };
    }
    markDates(of);
    return { ...c, o: { ...c.o, xv: { of } } };
  });
}

/** The notes about the offices of the tables, and how the sheets follow the offices; nothing when no table has any. */
function officeSheets(p: Paper, r: Report, pieces: (Partial<Piece> | null)[], d: ISODate): OfficeSheets | undefined {
  const recs = [r as Table, ...((r.more || []) as Table[])].map((t) => (hasRec(t) ? readRec(t.rec) : null));
  const first = recs.find((x) => !!x?.offices);
  if (!first) return undefined;
  const src = p.src ?? NOBODY_ANSWERS;
  if (src.away) p.warnings.push(DESK_LINE);
  else if (p.src)
    for (const rec of recs) if (rec?.offices) p.warnings.push(...officeNotes(rec, src.offices, d, p.when.today));
  const of = pieces.map((x) => x?.at ?? null);
  const at = new Set(of.flatMap((x) => x ?? []));
  return { groups: first.offices!.each && !src.away ? eachGroups(first, src.offices, at) : null, of };
}

/**
 * The form with its records and `x:` values for paper day `d`; the same object when it has neither.
 * @param src - the answers of the offices; without it a table of many offices stays empty with a warning
 */
export function resolveRec(
  s: AppState,
  r: Report,
  d: ISODate,
  clock: When = { today: d, now: 0 },
  src?: OfficeSource,
): RecResolved {
  const wants = (t: Table): boolean => hasRec(t) || hasX(t);
  if (!wants(r) && !(r.more || []).some(wants)) return { r, ids: null, warnings: [] };
  const warnings: string[] = [];
  const paper = (t: Table): Paper => ({ s, warnings, src, when: { ...clock, paper: tableDay(s, t.tday, d) } });
  const make = (t: Table, name: string): Partial<Piece> | null => {
    if (hasRec(t)) return recPiece(paper(t), t, name);
    return hasX(t) ? { cols: listCols(paper(t), t) } : null;
  };
  const first = make(r, r.title || r.name || 'Πίνακας');
  const made = (r.more || []).map((t) => make(t, t.title || 'Πίνακας'));
  const more = (r.more || []).map((t, i): RepTable => {
    const m = made[i];
    if (!m) return t;
    const { n: _n, at: _at, ...part } = m;
    return { ...t, ...part };
  });
  const offices = officeSheets(paper(r as Table), r, [first, ...made], d);
  const { n, at: _at, ...part } = first ?? {};
  return {
    r: { ...r, ...part, ...(r.more ? { more } : {}) },
    ids: n === undefined ? null : Array.from({ length: n }, (_, i) => i),
    warnings,
    ...(offices ? { offices } : {}),
  };
}
