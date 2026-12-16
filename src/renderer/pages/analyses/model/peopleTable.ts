// The «Πίνακας ατόμων» as rows: the people of the groups (Ή), a cell for each column, the groups with their lines, the order.
//
// Purpose: pure `buildPeople(def, answer, state)` joins the answers of the engine by the key of the person ('p:<id>' /
//   'c:<id>'): the people = the union of the groups of conditions (or `def.only`), a person field = the value of the group
//   that holds him, a number = the row of the person (a person with no row has 0), an own field = the row of the person
//   («—» when the formula has no value for him: a division by 0, never 0). `PeopleView` is what the screen draws and the
//   Excel writes; `viewSheet` is its sheet.
// Does NOT: ask the worker (usePeopleTable.ts), change the definition (peopleEdit.ts) or draw (ui/PeopleGrid.tsx).
// Owner layer: renderer/pages/analyses. Why: the totals of a group line are added from the cells the table shows, and the
//   mean is the sum divided by the people of the group; every number was made by the engine.
// Covering test: test/analyses-people.test.ts.
import type { Query, Table } from '../../../../core/analytics/types';
import type { AppState } from '../../../../shared/domain';
import type { AnalysisSheet } from '../../../../shared/ipc/analysis';
import { colWord } from './peopleCols';
import { fmtResult, fmtVal } from './fieldTrial';
import { colAsk, fieldAsk, fieldsNeeded, groupAsk, liveGroups } from './peopleAsk';
import { NAME_COL, type PeopleCol, type PeopleDef } from './peopleDef';
import { whoRows } from './view';

/** What an answer lookup gives: the table of a question, or null when it is not there (yet, or it failed). */
export type Answer = (q: Query) => Table | null;
/** One cell: its text, its number (null = no number), the value rows are sorted by, and the width of its bar (0 to 1, or null). */
export interface PCell {
  text: string;
  num: number | null;
  sort: number | string | null;
  bar: number | null;
}
/** One person. */
export interface PRow {
  key: string;
  /** Rank and name. */
  name: string;
  cells: PCell[];
}
/** A group of rows with its line «Θ7 · 15 άτομα · 42 υπηρεσίες · μ.ό. 2,8». */
export interface PGroup {
  key: string;
  title: string;
  line: string;
  rows: PRow[];
  /** The sum of each column (null for a person field and for an own field). */
  sums: (number | null)[];
}
/** What the screen draws. */
export interface PeopleView {
  heads: string[];
  /** The id of each column after the name, in the order of `heads` (without its first). */
  ids: string[];
  groups: PGroup[];
  people: number;
  /** False while a question the table needs has not been answered. */
  ready: boolean;
}
const collator = new Intl.Collator('el');
const EMPTY = '—';
const fmtNum = (v: number): string => fmtVal(v, Number.isInteger(v) ? 0 : 1);
/** «15 άτομα», «1 άτομο». */
export const peopleWord = (n: number): string => n + (n === 1 ? ' άτομο' : ' άτομα');

/** The value of a person field for each person: key → label and the place of its group in the engine's order. */
function valuesOf(t: Table | null): Map<string, { label: string; at: number }> {
  const out = new Map<string, { label: string; at: number }>();
  for (const [i, r] of (t?.rows ?? []).entries()) {
    // the group of an empty value («—») is no value: the person has none, and an empty cell sorts last
    if (r.key === '') continue;
    for (const k of t?.who[i]?.[0] ?? []) out.set(k, { label: r.label, at: i });
  }
  return out;
}
/** The people of the table: `only`, or the union of the groups of conditions; null while a group has no answer. */
function keysOf(d: PeopleDef, answer: Answer): string[] | null {
  if (d.only) return d.only;
  const keys = new Set<string>();
  for (const g of liveGroups(d)) {
    const t = answer(groupAsk(d, g));
    if (!t) return null;
    for (const r of t.rows) if (r.key) keys.add(r.key);
  }
  return [...keys];
}
/** A reader of the cell of a column for a person key. */
type Cells = (key: string) => PCell;
function numberCells(c: Extract<PeopleCol, { kind: 'num' | 'own' }>, t: Table | null): Cells {
  if (!t) return none;
  const at = new Map(t.rows.map((r, i) => [r.key, i]));
  return (key) => {
    const i = at.get(key);
    // a number of another source: a man with no row has done nothing (0); an own field with no row has no value
    if (i === undefined) return c.kind === 'num' ? { text: '0', num: 0, sort: 0, bar: null } : none();
    if (c.kind === 'own' && t.none?.cells[i]?.[0]) return none();
    const v = t.cells[i][0];
    return { text: c.kind === 'own' ? fmtResult(v, c.look ?? {}) : fmtNum(v), num: v, sort: v, bar: null };
  };
}
const none = (): PCell => ({ text: EMPTY, num: null, sort: null, bar: null });
function fieldCells(t: Table | null): Cells {
  const vals = valuesOf(t);
  return (key) => {
    const v = vals.get(key);
    // the label is what is shown, the place of the group in the engine's order sorts it (a room 10 comes after a room 9)
    return v ? { text: v.label, num: null, sort: v.at, bar: null } : none();
  };
}
const colCells = (d: PeopleDef, c: PeopleCol, answer: Answer): Cells => {
  const q = c.kind === 'field' ? fieldAsk(d, c.field) : colAsk(d, c);
  const t = q ? answer(q) : null;
  return c.kind === 'field' ? fieldCells(t) : numberCells(c, t);
};
const emptyFirst = (a: number | string | null, b: number | string | null): number | null =>
  a === null || b === null ? (a === b ? 0 : a === null ? 1 : -1) : null;
/** Compares two cells of one column; an empty one is always last, whatever the direction. */
function byCell(a: PCell, b: PCell, dir: 'asc' | 'desc'): number {
  const e = emptyFirst(a.sort, b.sort);
  if (e !== null) return e;
  const x = a.sort as number | string;
  const y = b.sort as number | string;
  const c = typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y));
  return dir === 'asc' ? c : -c;
}
/** The line of a group: the title, the people, and the sum and the mean of the first number column. */
function lineOf(title: string, rows: PRow[], cols: PeopleCol[], sums: (number | null)[]): string {
  const k = cols.findIndex((c) => c.kind !== 'field');
  const parts = [title, peopleWord(rows.length)].filter(Boolean);
  const c = cols[k];
  if (!c || c.kind === 'field') return parts.join(' · ');
  const vals = rows.flatMap((r) => (r.cells[k].num === null ? [] : [r.cells[k].num as number]));
  const mean = vals.length ? vals.reduce((a, b) => a + b, 0) / (c.kind === 'num' ? rows.length : vals.length) : null;
  const sum = sums[k];
  return [
    ...parts,
    ...(sum === null ? [] : [fmtNum(sum) + ' ' + (c.kind === 'num' ? c.unit : c.label)]),
    ...(mean === null ? [] : ['μ.ό. ' + fmtVal(mean, 1)]),
  ].join(' · ');
}
const sumsOf = (rows: PRow[], cols: PeopleCol[]): (number | null)[] =>
  cols.map((c, k) => (c.kind === 'num' ? rows.reduce((a, r) => a + (r.cells[k].num ?? 0), 0) : null));

/** The groups of the rows: one group when `groupBy` is null; else the values of the field, in the order of the engine. */
function split(d: PeopleDef, rows: PRow[], answer: Answer): { key: string; title: string; at: number; rows: PRow[] }[] {
  if (!d.groupBy) return [{ key: '', title: '', at: 0, rows }];
  const vals = valuesOf(answer(fieldAsk(d, d.groupBy)));
  const out = new Map<string, { key: string; title: string; at: number; rows: PRow[] }>();
  for (const r of rows) {
    const v = vals.get(r.key);
    const key = v ? String(v.at) : EMPTY;
    const g = out.get(key) ?? { key, title: v?.label ?? EMPTY, at: v?.at ?? Number.MAX_SAFE_INTEGER, rows: [] };
    g.rows.push(r);
    out.set(key, g);
  }
  return [...out.values()].sort((a, b) => a.at - b.at);
}

/** The view of the table from the answers that are there. */
export function buildPeople(
  d: PeopleDef,
  answer: Answer,
  state: Pick<AppState, 'people' | 'gone' | 'cadreList'>,
): PeopleView {
  const heads = ['Βαθμός και όνομα', ...d.cols.map((c) => colWord(d.source, c))];
  const ids = d.cols.map((c) => c.id);
  const keys = keysOf(d, answer);
  const ready = keys !== null && peopleReady(d, answer);
  if (!keys) return { heads, ids, groups: [], people: 0, ready };
  const readers = d.cols.map((c) => colCells(d, c, answer));
  const names = whoRows(state, keys);
  const place = new Map(names.map((n, i) => [n.key, i]));
  const barAt = d.cols.findIndex((c) => c.id === d.bar);
  const rows: PRow[] = names.map((n) => ({
    key: n.key,
    name: (n.rank + ' ' + n.name).trim(),
    cells: readers.map((r) => r(n.key)),
  }));
  const top = barAt < 0 ? 0 : rows.reduce((m, r) => Math.max(m, r.cells[barAt].num ?? 0), 0);
  if (barAt >= 0)
    for (const r of rows) r.cells[barAt] = { ...r.cells[barAt], bar: top > 0 ? (r.cells[barAt].num ?? 0) / top : 0 };
  const ordered = split(d, rows, answer).map((g) => {
    const sums = sumsOf(g.rows, d.cols);
    const sorted = sortRows(d, g.rows, place);
    return { key: g.key, title: g.title, line: lineOf(g.title, sorted, d.cols, sums), rows: sorted, sums, at: g.at };
  });
  return { heads, ids, groups: sortGroups(d, ordered), people: rows.length, ready };
}
/** True when every question of the table is answered. */
function peopleReady(d: PeopleDef, answer: Answer): boolean {
  const asks = [
    ...fieldsNeeded(d).map((f) => fieldAsk(d, f)),
    ...d.cols.flatMap((c) => (c.kind === 'field' ? [] : [colAsk(d, c) as Query])),
  ];
  return asks.every((q) => answer(q) !== null);
}
function sortRows(d: PeopleDef, rows: PRow[], place: Map<string, number>): PRow[] {
  const o = d.order;
  const k = o ? d.cols.findIndex((c) => c.id === o.col) : -1;
  const byName = (a: PRow, b: PRow): number => (place.get(a.key) ?? 0) - (place.get(b.key) ?? 0);
  if (!o) return [...rows].sort(byName);
  if (o.col === NAME_COL) return [...rows].sort((a, b) => (o.dir === 'asc' ? byName(a, b) : byName(b, a)));
  if (k < 0) return [...rows].sort(byName);
  return [...rows].sort((a, b) => byCell(a.cells[k], b.cells[k], o.dir) || byName(a, b));
}
/** The groups in the order of the column too, when it is a number: the biggest sum first for «↓». */
function sortGroups<G extends PGroup & { at: number }>(d: PeopleDef, groups: G[]): G[] {
  const o = d.order;
  const k = o ? d.cols.findIndex((c) => c.id === o.col) : -1;
  if (!o || k < 0 || d.cols[k].kind !== 'num') return groups;
  return [...groups].sort((a, b) => ((a.sums[k] ?? 0) - (b.sums[k] ?? 0)) * (o.dir === 'asc' ? 1 : -1) || a.at - b.at);
}

/** The sheet for «Αποθήκευση σε Excel»: every person (not only the first rows of a group), the group in the first column. */
export function viewSheet(title: string, d: PeopleDef, v: PeopleView, span: string): AnalysisSheet {
  const grouped = !!d.groupBy;
  const cell = (c: PCell): string | number => (c.num !== null ? c.num : c.text);
  const rows = v.groups.flatMap((g) =>
    g.rows.map((r) => [...(grouped ? [g.title] : []), r.name, ...r.cells.map(cell)]),
  );
  return {
    title,
    heads: [...(grouped ? ['Ομάδα'] : []), ...v.heads],
    rows,
    span,
  };
}
