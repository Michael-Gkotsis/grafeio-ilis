// The shapes of one configurable table of the page «Αναλύσεις».
//
// Purpose: the definition of a table (`TableDef`), its answer (`TableAnswer`), the column texts (`ColText`) and
//   the list behind one number (`WhoAnswer`).
// Does NOT: compute anything or know about the screen.
// Owner layer: core/tableview (pure: no fs, no Electron, no React).
// Why: one JSON shape goes over IPC, through the worker and into a saved view later.
// Covering test: test/tableview-*.test.ts.
import type { ISODate } from '../lib/dates';
import type { ScreenRef } from './columnsMeta';
import type { Comparison } from './compareTypes';
import type { Bucket, TimeStep } from './time';
import type { OwnCol } from './own/types';
import type { OwnRow } from './ownrow/types';
import type { PctAnswer, PctSpec } from './percent/types';

/** The key of lines made by a field of the unit («ανά Δίπλωμα»). */
export type OwnKey = `of:${string}`;
/** The groups a soldier can be put in for the lines of a table. */
export type LineGroup = ReadyGroup | OwnKey;
/** The groups every office has. */
export type ReadyGroup = 'room' | 'platoon' | 'rank' | 'esso' | 'si' | 'eid' | 'spec' | 'post' | 'role';
/** The groups of the filters: also «man», each soldier by himself (only a filter: never lines or a comparison). */
export type GroupKey = LineGroup | 'man';
/** The things a row can be, besides a day, a soldier, a group or an office. */
export type ThingKey =
  | 'cadre'
  | 'status'
  | 'seat'
  | 'weapon'
  | 'place'
  | 'wmove'
  | 'out'
  | 'vehicle'
  | 'material'
  | 'aev'
  | 'req'
  | 'smove'
  | 'end'
  | 'note'
  | 'cabs'
  | 'cduty'
  | 'cmeas'
  | 'room'
  | 'bed'
  | 'locker';
/**
 * What one row is. `office` = one row for each office in «Όλη η Μονάδα», else one row for the whole office. `thing` =
 * one record of `of`; `under` = a text column of it that puts a group line above its rows, `fold` = only the group lines.
 */
export type RowSpec =
  /** `step` = one row for each week (Monday to Sunday) or month; missing = each day. */
  | { by: 'day'; step?: 'week' | 'month' }
  | { by: 'person'; under?: LineGroup }
  | { by: 'group'; key: LineGroup }
  | { by: 'office' }
  | { by: 'thing'; of: ThingKey; under?: string; fold?: true };
/** The days the table is about. `ahead` starts tomorrow. */
export type PeriodSpec =
  | { k: 'today' }
  | { k: 'month'; ym?: string }
  | { k: 'months3' }
  | { k: 'esso' }
  | { k: 'year' }
  | { k: 'range'; from: ISODate; to: ISODate }
  | { k: 'ahead'; days: number };
/** The closing lines of a table. */
export type EndKey = 'total' | 'mean' | 'max' | 'min';

/**
 * One condition on a column (`f` = column id). `is` / `not`: a text column, `v` = group ids ('' = no value). `min` /
 * `max`: a number column (`v` a number) or a date column (`v` an ISO day). `yes` / `no`: a set column (he is in it), else the column has a value.
 */
export type Cond =
  | { f: string; op: 'is' | 'not'; v: string[] }
  | { f: string; op: 'min' | 'max'; v: number | ISODate }
  | { f: string; op: 'yes' | 'no' };

/** Who a table counts besides the usual soldiers (count.ts). */
export type CountWho = 'cadre' | 'all';

/** A table as the user set it. */
export interface TableDef {
  v: 1;
  row: RowSpec;
  cols: string[];
  period: PeriodSpec;
  /** `cadre` = only the cadre, `all` = soldiers and cadre; missing = soldiers. Rows of days, groups and offices. */
  count?: CountWho;
  sort?: { col: string; dir: 'up' | 'down' };
  ends?: EndKey[];
  /** The screen draws rows as columns (the engine answer is the same). */
  turned?: boolean;
  /** Which soldiers count, for every row kind: the groups are joined with «ή», the conditions of a group with «και». */
  who?: Cond[][];
  /** Which rows stay, by their numbers (`min` / `max` only). Not for person rows. */
  rows?: Cond[][];
  /** Row keys hidden by hand. */
  hide?: string[];
  /** The table compares named things, in this order; `turned` is then true (compare.ts). */
  cmp?: Comparison;
  /**
   * Set by the engine only (never read from a stored definition): «Σύνολο» also counts the columns of groups. The table
   * behind one period of a comparison of periods, which shows numbers like «Υπηρεσίες ανά άτομο».
   */
  everybody?: true;
  /** Columns drawn with a bar (the engine ignores it). */
  bars?: string[];
  /** The reference day of the day numbers and facts, when it is inside the period. Not for a table of days. */
  day?: ISODate;
  /** Second sort column (ties of `sort`). */
  then?: { col: string; dir: 'up' | 'down' };
  /** The columns the user made (at most 12); `cols`, `sort` and `bars` name them by id. */
  own?: OwnCol[];
  /**
   * The rows the user made (at most 12). An empty list is set by the engine only: it asks for the `sources` of the
   * answer (the table of one office of «Όλη η Μονάδα»).
   */
  ownRows?: OwnRow[];
  /** One column also given for each step of the period (at most 62 steps); not with `cmp`, days or things. */
  split?: { step: TimeStep; col: string };
  /** Columns shown (also) as a percentage, by column id (percent/). */
  pct?: Record<string, PctSpec>;
  /** Set by the engine only (never stored): also answer these columns for each step (split.ts). */
  per?: { step: TimeStep; cols: string[]; ends: EndKey[]; fold: string[] };
}

/** The moment of the question, from the app clock of the caller. */
export interface When {
  today: ISODate;
  /** Minutes from midnight. */
  now: number;
  /** The day of a paper of Έντυπα: the period counts from it, while «now» columns still follow `today`. */
  paper?: ISODate;
  /** The groups («Ομάδα») of records a table of «Κατάσταση» leaves out: those of a function the user closed. */
  skip?: string[];
}

/** A value of one cell; null = no value (the screen shows «—», never 0). */
export type CellV = number | string | null;
/** The mark of a day row. */
export type DayTag = 'today' | 'holiday' | 'weekend';

/** One line of a table. */
export interface TRow {
  key: string;
  /** The line of the own office in a table of offices. */
  self?: true;
  /** A thing line that is not one more record («Χωρίς θάλαμο»): the counts leave it out. */
  extra?: true;
  label: string;
  kind: 'row' | 'group';
  cells: CellV[];
  tag?: DayTag;
  /** A day row after today (also a weekend or a holiday). */
  future?: true;
  /** A day row after today that has seats and no seat has a name yet: «Ελεύθεροι» has no value there. */
  unplanned?: true;
  /** People behind the line (group and office lines). */
  n?: number;
  /** The cadre member of a thing row. */
  cid?: string;
  /** A group line above person rows: its persons before `who` and `hide`, when that differs from `n`. */
  of?: number;
  /** The soldier of a person line. */
  pid?: number;
  /** A second line under the name of a compared period («01/11–23/11»). */
  sub?: string;
  /** «ΑΝΤΩΝΙΟΥ Θ.» of a person line, for the summary. */
  short?: string;
  /** The room word of a person line («Θ3»), for the summary. */
  room?: string;
  /** A line of offices under another line: how many steps below the first level (tree.ts). */
  depth?: number;
  /** The key of the line this one sits under. */
  up?: string;
  /** A line with lines under it. */
  opens?: true;
}
/** One closing line. */
export interface TEnd {
  key: EndKey;
  label: string;
  cells: CellV[];
}
/** The age of the data of one office below («Όλη η Μονάδα»). */
export interface OfficeAge {
  id: string;
  name: string;
  day: ISODate | null;
  noApp?: boolean;
}
/** The answer to a `TableDef`. */
export interface TableAnswer {
  ok: true;
  from: ISODate;
  to: ISODate;
  /** Reference day: today when the period holds it, else the last day (`ahead`: the first day). */
  ref: ISODate;
  rows: TRow[];
  ends: TEnd[];
  /** How many days the closing lines of a table of days fold. */
  endDays?: number;
  /** Office mean of duties per soldier who does duties (when the table has «Διαφορά από τον μέσο όρο»). */
  mean?: number;
  /** Today's numbers for the summary of a table of days. */
  todayNums?: { total: number; present: number; away: number; free: number };
  /** Numerator and denominator of the ratio columns over everybody (for merging offices). */
  ratios?: Record<string, [number, number]>;
  ages: OfficeAge[];
  /** A comparison of two that asks for it: second minus first, one for each column. */
  diff?: CellV[];
  /** The heading of the first column when the lines are made by an own field: its name. */
  head?: string;
  /** Only with `who`, `rows` or `hide`: the rows that stay, the rows with no filter and the rows hidden by hand. */
  shown?: { n: number; of: number; hidden: number };
  /** Day columns that give a plain number, which `who` cannot cut: their cells are empty. */
  uncut?: string[];
  /** The noun of the first-level lines of a tree of offices («μονάδα», «μονάδες»). */
  officeWords?: [string, string];
  /** A table of offices with the own office in it: whether its line shows, was hidden by hand or filtered out. */
  self?: 'shown' | 'hidden' | 'filtered';
  /** The own rows, in the order of the definition; only when it has them. */
  ownRows?: OwnRowAnswer[];
  /** Only with `pct`: the percentages of the columns, by column id. */
  pct?: Record<string, PctAnswer>;
  /** Only with `split`: the column of the split, step by step. */
  split?: SplitAnswer;
  /** The columns whose cells are means over days: the screen writes them with one decimal. */
  averaged?: string[];
  /** A sentence the screen shows about these numbers. */
  note?: string;
  /** Between the engine and the split only (never in the answer of a table): one table for each step. */
  buckets?: TableAnswer[];
  /** Between the engine and the own rows only (never in the answer of a table): every line before `rows` and `hide`. */
  sources?: RowSources;
}

/** A step of a split: a `Bucket` with its marks. */
export type SplitHead = Bucket & { tag?: 'today'; future?: true };
/** The split of one column over the steps of the period. */
export interface SplitAnswer {
  col: string;
  heads: SplitHead[];
  /** The cells of each row, by row key, one for each step. */
  rows: Record<string, CellV[]>;
  /** The cells of each closing line. */
  ends: Partial<Record<EndKey, CellV[]>>;
  /** The cells of each own row, by its id. */
  own?: Record<string, CellV[]>;
}

/** One line an own row can be made from. */
export interface RowSource {
  key: string;
  label: string;
  cells: CellV[];
  /** Numerator and denominator of the ratio columns, by column id. */
  ratios?: Record<string, [number, number]>;
  /** The line this one is a part of (offices under offices). */
  up?: string;
}
export interface RowSources {
  rows: RowSource[];
  /** Everybody of the office: its line in «Όλη η Μονάδα» above soldiers with no group lines. */
  all?: RowSource;
}
/** How one number of an own row is written; `points` = a difference of two percentages («μον.»). */
export interface CellFmt {
  dec: 0 | 1 | 2;
  signed?: true;
  pct?: true;
  points?: true;
}
/** An own row of an answer. `cells` and `fmt` are one for each column of the table. */
export interface OwnRowAnswer {
  id: string;
  name: string;
  cells: CellV[];
  fmt: CellFmt[];
  /** The rows of the formula that the table has, with their numbers (also hidden ones). */
  parts: { key: string; label: string; cells: CellV[] }[];
  /** Keys of the formula that the table has no more. */
  missing?: string[];
  /** The row is its rows together (it has a list of people). */
  adds?: true;
  /** Only with `adds`: the number of each column the engine asked, by id, for the trial of an own column. */
  nums?: Record<string, CellV>;
  /** Only with `adds`: numerator and denominator of the ratio columns. */
  ratios?: Record<string, [number, number]>;
  /** Two of its rows count some people twice (an office and an office under it). */
  overlap?: true;
}
/** A failed question. */
export interface TableError {
  ok: false;
  error: string;
}
export type TableResult = TableAnswer | TableError;

/** The list behind one number. */
export interface WhoAnswer {
  ok: true;
  title: string;
  heads: string[];
  rows: { pid?: number; cid?: string; name: string; cells: string[] }[];
  /** The number of the cell. */
  n: number;
  note?: string;
}
export type WhoResult = WhoAnswer | TableError;

/** Where the same number is on another screen, or why there is none. */
export type ColPage = ScreenRef | { none: string };

/** What the screen reads about a column (no functions: it goes over IPC). */
export interface ColText {
  id: string;
  name: string;
  /** The heading of its percentage («Ποσοστό αποσπασμένων»); missing = «<name> %». */
  pctName?: string;
  /** The column can also count the cadre (count.ts). */
  cadre?: true;
  section: string;
  /** `day` = a number of one day, `period` = of the period, `fact` = of the soldier at the reference day. */
  shape: 'day' | 'period' | 'fact';
  /** What the column gives for a soldier or a day; the screen picks the kind of condition by it. */
  val: 'set' | 'num' | 'text';
  means: string;
  how: string;
  not?: string;
  /** Shown under «Άλλες μέρες» when the period holds future days. */
  ahead?: string;
  /** Shown under «Άλλες μέρες»: what the column gives on the other days. */
  days?: string;
  page: ColPage;
  /** A day number over several days: added, averaged, or no value (overDays.ts). */
  overDays?: 'sum' | 'mean' | 'none';
  /** The number depends on the hour of the day. */
  clock: boolean;
  dec: 0 | 1 | 2;
  signed?: boolean;
  /** The number is a percentage: written with «%». */
  pct?: true;
  total: 'count' | 'ratio' | 'none';
  /** A sum or mean of an own number: nobody with a value is «—», and it is never a percentage. */
  ownSum?: true;
  /** The row kinds it fits. */
  rows: RowSpec['by'][];
  /** A column of one kind of thing (with `rows: ['thing']`). */
  of?: ThingKey;
  /** A text column of a thing that can group rows and be filtered by its values. */
  split?: true;
  /** A thing column whose number of one row has a list behind it. */
  opens?: true;
  /** One of «Μία στήλη για κάθε …»: the panel folds the family. */
  family?: { id: string; label: string };
  /** The id belongs to one office (a service, an own field): «Όλη η Μονάδα» cannot show it. */
  local?: true;
  /** The app keeps no history of this fact: on every day but today it has no value. */
  now?: true;
  /** A column of another thing that counts over the period, so it can be split in steps. */
  steps?: true;
  /** The cell is an ISO date (sorts as a date, shown dd/mm/yyyy). */
  date?: true;
  /** A set of people who are not in the strength, which `who` cannot cut. */
  noCut?: true;
}
