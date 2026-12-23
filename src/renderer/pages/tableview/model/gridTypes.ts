// The shapes of the table as drawn (model/grid.ts makes it, model/splitGrid.ts adds the steps of a split column).
//
// Purpose: `Grid` and its parts.
// Does NOT: hold any logic.
// Owner layer: renderer/pages/tableview (types). Why: a file apart, so the two models make no import loop.
// Covering test: test/tableview-view.test.ts.
import type { CellV, SplitHead, TRow } from '../../../../core/tableview';

/** The percentage next to a number; `quiet` = not drawn (a 0 needs no «0,0%»). */
export interface GPct {
  value: number | null;
  text: string;
  quiet: boolean;
}

/** What a row is for the list behind its numbers. */
export type RowKind = 'day' | 'person' | 'group' | 'office' | 'thing' | 'total';

/** One cell as drawn. */
export interface GCell {
  value: CellV;
  text: string;
  zero: boolean;
  /** The number has a list of people behind it. */
  press: boolean;
  /** The decimals of a number of an own row, for the Excel. */
  dec?: number;
  /** Goes to the Excel as its text («+2 μον.»). */
  asText?: true;
  /** The width of the bar, in % of the largest number of the rows; no bar when undefined. */
  bar?: number;
  /** The number of the bar is below zero. */
  neg?: boolean;
  /** Its percentage, shown next to it. */
  pct?: GPct;
}
/** One column. */
export interface GCol {
  id: string;
  name: string;
  /** The heading of its percentages; missing = «<name> %». */
  pctName?: string;
  means: string;
  /** Words (left aligned), not numbers. */
  words: boolean;
  /** A column the user made: drawn on its own ground; its decimals and «%» for the Excel. */
  own?: { dec: 0 | 1 | 2; pct: boolean };
  /** Numbers, so it can have a bar. */
  numeric: boolean;
  /** The first sort is on this column. */
  sorted?: 'up' | 'down';
  /** The first column of its section. */
  first: boolean;
  /** The heading on the screen when it is not the name («Σύνολο», «30/11»). */
  head?: string;
  /** A step of a split column; the name then says its days, for the Excel. */
  step?: SplitHead;
  /** The column of the whole period of a split: it stays in view when the steps scroll. */
  pin?: true;
  /** Shown (also) as a percentage. */
  pct?: 'pct' | 'both';
}
/** A heading over some columns. */
export interface GSection {
  label: string;
  span: number;
  /** The heading of a split column: its words stay in view. */
  split?: true;
}
/** One row. */
export interface GRow {
  key: string;
  label: string;
  /** Grey weekday before the date of a day row. */
  weekday?: string;
  tag?: TRow['tag'];
  future?: boolean;
  group?: boolean;
  /** The days under the name of a compared period, or of a week or month that the period cuts. */
  sub?: string;
  /** A row of a week or a month: its days show beside its name. */
  stepRow?: true;
  /** «18 στρατιώτες» after a group line. */
  count?: string;
  pid?: number;
  /** A cadre member: the name opens his card. */
  cid?: string;
  /** The line «Από αύριο …» goes above this row. */
  cut?: boolean;
  /** A row the user made. */
  mine?: true;
  /** A tree of offices: the steps below the first level, the line above, and whether this one has lines under it. */
  depth?: number;
  up?: string;
  opens?: boolean;
  /** Set on the shown lines of a tree (officeTree.ts): the names line up, and `open` says which way «▸» points. */
  tree?: boolean;
  open?: boolean;
  cells: GCell[];
}
/** One closing line. */
export interface GEnd {
  key: string;
  label: string;
  cells: GCell[];
}
/** The whole table. */
export interface Grid {
  rowHead: string;
  sections: GSection[];
  cols: GCol[];
  rows: GRow[];
  /** The rows the user made: after the rows, before the closing lines. Never sorted, hidden or ticked. */
  mine?: GRow[];
  ends: GEnd[];
  /** The column «Διαφορά» of a comparison of two: one cell for each column. */
  diff?: GCell[];
  /** The lines are the things of a comparison: they get wider columns. */
  compared?: true;
}
