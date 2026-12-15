// The shapes of the «Αναλύσεις» query engine: a question, its answer and the rows it is made from.
//
// Purpose: `Query` (what to measure, split by what, with which filters, over which days), `Result` (the table of
//   numbers with the rows behind every cell), `FactRow`, `FieldDef`, `SourceId`.
// Does NOT: read the state (sources*.ts), run a query (query.ts) or draw anything.
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: the screen (L25.4) and the «Πίνακας από ανάλυση» of Έντυπα (L25.8) must speak the same language, so the
//   question is plain data: no function, no text that becomes code.
// Covering tests: test/analytics-query.test.ts, test/analytics-registry.test.ts.
import type { ISODate } from '../lib/dates';

/** The sources: «what you count». */
export const SOURCE_IDS = [
  'people',
  'cadre',
  'status',
  'cadreAbs',
  'requests',
  'duties',
  'cadreDuties',
  'caps',
  'exits',
  'hkai',
  'assets',
  'assetEvents',
  'weaponMoves',
  'notes',
  'papers',
  'metrics',
] as const;
/** The id of a source. */
export type SourceId = (typeof SOURCE_IDS)[number];

/** A value of a field of a row: text, number (a count, a room), yes/no or empty. */
export type Val = string | number | boolean | null;
/** `cat` = a value from a list (a group), `num` = a number (sum, mean…), `date` = an ISO day, `bool` = yes/no. */
export type FieldType = 'cat' | 'num' | 'date' | 'bool';
/** One field a source offers. `src` = the `Person` field it comes from (the registry checks it). */
export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  src?: string;
  /** Text before a number in a group's label (a room 7 reads «Θ7»); the group still sorts as a number. */
  pre?: string;
}
/**
 * One fact: `id` is the record behind it (status id, `day|seat`…), `office` the office name ('' = own office), `who`
 * the person for the drill ('p:<id>' soldier, 'c:<id>' cadre member), `v` the values by field key.
 */
export interface FactRow {
  id: string;
  office: string;
  who?: string;
  /** The people behind a number of a day (a «μέγεθος» of the kind set of people): 'p:<id>' / 'c:<id>' keys. */
  members?: string[];
  v: Record<string, Val>;
  /** The person fields of the row's person, shared by all his rows (not copied). `v` wins on the same key. */
  pv?: Record<string, Val>;
}
/** The value of field `key` of row `r`: its own value, else the person field. The key is checked by `fieldIn` first. */
export const valOf = (r: FactRow, key: string): Val | undefined => {
  const x = r.v[key];
  return x !== undefined ? x : r.pv ? r.pv[key] : undefined;
};

/** The range of days of a question, both days included. */
export interface DayRange {
  from: ISODate;
  to: ISODate;
}
/** How a date field is cut into groups. */
export type DateBy = 'day' | 'week' | 'month' | 'weekday';
/** One thing the table is split by: any `cat` or `bool` field, or a date field with `by` (default 'day'). */
export interface Dim {
  field: string;
  by?: DateBy;
}
/** The 8 filters. A date or a number is compared as such; `hasText` ignores case, accents and Latin look-alikes. */
export type Filter =
  | { op: 'is' | 'isNot'; field: string; value: Val }
  | { op: 'oneOf' | 'noneOf'; field: string; values: Val[] }
  | { op: 'atLeast' | 'atMost'; field: string; value: number | string }
  | { op: 'between'; field: string; lo: number | string; hi: number | string }
  | { op: 'hasText'; field: string; text: string };
/** What is computed for the rows of a cell. */
export type BaseMeasure =
  | { kind: 'count' }
  | { kind: 'distinct'; field: string }
  | { kind: 'sum' | 'mean' | 'min' | 'max' | 'median'; field: string };
/** One side of an own measure: a base measure over the rows of the cell that pass `only` (none = all of them). */
export interface FormulaPart {
  m: BaseMeasure;
  only?: Filter[];
}
/** 'pct' = a ÷ b × 100 (one decimal), 'div' = a ÷ b (two decimals), 'minus' = a − b, 'plus' = a + b. */
export type FormulaOp = 'pct' | 'div' | 'minus' | 'plus';
/** The four operations of an own measure, in the order of the window (here, not in formula.ts, so `saved.ts` stays small). */
export const FORMULA_OPS: readonly FormulaOp[] = ['pct', 'div', 'minus', 'plus'];
/** The kinds a part of an own measure may measure (never a share or a difference: they need the whole table). */
export const BASE_KINDS: readonly BaseMeasure['kind'][] = ['count', 'distinct', 'sum', 'mean', 'min', 'max', 'median'];
/** An own measure («Δικό μου μέγεθος», L25.7): `a` and `b` are measured in each cell, then `op` joins them. */
export interface FormulaMeasure {
  kind: 'formula';
  a: FormulaPart;
  op: FormulaOp;
  b: FormulaPart;
  /** The name the user gave (1 to 80 characters); missing = `formulaText` makes the words. */
  label?: string;
}
/**
 * A base measure, a derived one (share, percent with one decimal, of the row, column or total, or difference from the
 * mean of the cells), or an own measure made of two base measures (`FormulaMeasure`; it has no share or difference).
 */
export type Measure =
  | BaseMeasure
  | { kind: 'shareRow' | 'shareCol' | 'shareTotal' | 'diffMean'; of?: BaseMeasure }
  | FormulaMeasure;

/** The question. `by` has 0, 1 (rows) or 2 (rows, columns) things. */
export interface Query {
  source: SourceId;
  range: DayRange;
  filters?: Filter[];
  by?: Dim[];
  measure: Measure;
}
/** A group: `key` is stable (for the drill and the saved question), `label` is the Greek text. */
export interface Key {
  key: string;
  label: string;
}
/** The answer: a table. `ids` and `who` hold, for every cell, the row ids and the people keys behind its number. */
export interface Table {
  cols: Key[];
  rows: Key[];
  cells: number[][];
  ids: string[][][];
  who: string[][][];
  rowTotals: number[];
  colTotals: number[];
  total: number;
  /** Offices that have no value for the asked field (later: the facts rows of a child office). */
  missing: string[];
}
/** `{ ok: true, … } | { ok: false, error }`; the error is a Greek sentence. */
export type Result = ({ ok: true } & Table) | { ok: false; error: string };

/**
 * How an analysis is drawn; 'auto' lets `chartAuto` choose. 'columns' = side by side, 'stacked' = in stacks (L25.4: a
 * kept analysis of an older version reads 'stacked' as 'auto').
 */
export type ChartKind = 'auto' | 'bars' | 'columns' | 'stacked' | 'line' | 'map' | 'tiles' | 'table';
/** Who may see it: missing = 'mine'; 'above' = the offices above may see it in the copy they get. */
export interface SavedAnalysis {
  id: string;
  name: string;
  query: Query;
  chart: ChartKind;
  share?: 'mine' | 'above';
  made: ISODate;
  changed?: ISODate;
  /** Place on the «Πίνακας ελέγχου» (L25.6). */
  pin?: number;
  /** The card takes two columns on the board (L25.6). Only `true` is stored. */
  wide?: true;
}
