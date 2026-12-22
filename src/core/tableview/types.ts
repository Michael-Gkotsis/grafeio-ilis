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

/** The groups a soldier can be put in. */
export type GroupKey = 'room' | 'platoon' | 'rank' | 'esso' | 'si';
/** What one row is. `office` = one row for each office in «Όλη η Μονάδα», else one row for the whole office. */
export type RowSpec =
  | { by: 'day' }
  | { by: 'person'; under?: GroupKey }
  | { by: 'group'; key: GroupKey }
  | { by: 'office' };
/** The days the table is about. `ahead` starts tomorrow. */
export type PeriodSpec =
  | { k: 'today' }
  | { k: 'month'; ym?: string }
  | { k: 'months3' }
  | { k: 'esso' }
  | { k: 'range'; from: ISODate; to: ISODate }
  | { k: 'ahead'; days: number };
/** The closing lines of a table. */
export type EndKey = 'total' | 'mean' | 'max' | 'min';

/** A table as the user set it. */
export interface TableDef {
  v: 1;
  row: RowSpec;
  cols: string[];
  period: PeriodSpec;
  sort?: { col: string; dir: 'up' | 'down' };
  ends?: EndKey[];
  /** The screen draws rows as columns (the engine answer is the same). */
  turned?: boolean;
}

/** The moment of the question, from the app clock of the caller. */
export interface When {
  today: ISODate;
  /** Minutes from midnight. */
  now: number;
}

/** A value of one cell; null = no value (the screen shows «—», never 0). */
export type CellV = number | string | null;
/** The mark of a day row. */
export type DayTag = 'today' | 'holiday' | 'weekend';

/** One line of a table. */
export interface TRow {
  key: string;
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
  /** The soldier of a person line. */
  pid?: number;
  /** «ΑΝΤΩΝΙΟΥ Θ.» of a person line, for the summary. */
  short?: string;
  /** The room word of a person line («Θ3»), for the summary. */
  room?: string;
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
  section: string;
  /** `day` = a number of one day, `period` = of the period, `fact` = of the soldier at the reference day. */
  shape: 'day' | 'period' | 'fact';
  means: string;
  how: string;
  not?: string;
  /** Shown with «Δεν μετρά» when the period holds future days. */
  ahead?: string;
  page: ColPage;
  /** The number depends on the hour of the day. */
  clock: boolean;
  dec: 0 | 1;
  signed?: boolean;
  total: 'count' | 'ratio' | 'none';
  /** The row kinds it fits. */
  rows: RowSpec['by'][];
}
