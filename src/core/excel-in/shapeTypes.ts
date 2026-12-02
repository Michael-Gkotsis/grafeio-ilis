// The result types of the shape detector: columns, rows, regions (matrix, list, grid), labels and counting formulas.
//
// Does NOT: hold any code; the detector is `shape.ts`.
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (#343, «Μηχανή προσαρμογής 1/4»); the shape detector was one 1000-line file, split to meet the size rules.
// Covering test: test/shape-accuracy.test.ts.
import type { SheetModel } from './sheetModel';
import type { Lexicon, Match } from './lexicon';

export interface ColInfo {
  c: number;
  text: string;
  leaf: string;
  parent: string;
  match: Match;
  total: boolean;
  panel: boolean;
}
export interface RowInfo {
  r: number;
  text: string;
  match: Match;
  total: boolean;
}
export interface Box {
  r1: number;
  r2: number;
  c1: number;
  c2: number;
}
export interface MatrixRegion extends Box {
  type: 'matrix';
  labelCol: number;
  headerRows: [number, number];
  cols: ColInfo[]; // data columns (c1..c2)
  rows: RowInfo[]; // data rows (r1..r2): ranks, totals, unknown custom rows
  numberingRow?: number; // the «1 2 3 …» row of column numbers, if any
  driven?: Driven; // the cells are formulas that count another sheet
}
export interface ListRegion extends Box {
  type: 'list';
  headerRows: [number, number];
  cols: ColInfo[];
  count: number; // rows with data
  totalRow?: number; // a «ΣΥΝΟΛΟ» row right after the data
  subkind: 'weapons' | 'people' | 'other';
}
export interface GridRegion extends Box {
  type: 'grid';
  headerRow: number;
  dayCols: [number, number];
  days: number;
  weekdayRow?: number;
  left: ColInfo[]; // columns before the days (A/A, name, post…)
  right: ColInfo[]; // columns after the days (totals, leave counts)
  spans: { r: number; c1: number; c2: number; text: string }[]; // merged multi-day cells
  people: number;
}
export type Region = MatrixRegion | ListRegion | GridRegion;
export interface LabelCell {
  r: number;
  c: number;
  text: string;
  match: Match;
  value: { r: number; c: number } | null; // where the value goes
  side: 'right' | 'below' | 'inside' | 'none';
  occupied?: boolean; // the value cell already has text
  place?: string; // «Αυλώνας, 25/09/26» → Αυλώνας
}
export interface CountCond {
  col: number;
  crit: string | null;
  ref?: string;
}
export interface DrivenCell {
  r: number;
  c: number;
  fn: string;
  conds: CountCond[];
}
export interface Driven {
  dataSheet: string;
  cells: number; // formula cells that count the data sheet
  critCols: { col: number; role: 'rank' | 'status' | 'other'; words: { text: string; match: Match; n: number }[] }[];
  rowCrit: Record<number, string>; // matrix row → the word counted in its rank column
  colCrit: Record<number, string>; // matrix column → the word counted in its status column
}
export interface FormulaSource {
  sheet: string;
  dataSheet: string;
  cells: DrivenCell[];
  critCols: Driven['critCols'];
}
export interface SheetShape {
  name: string;
  state: SheetModel['state'];
  regions: Region[];
  labels: LabelCell[];
  formulas: FormulaSource[];
  roles: string[];
}
export interface BookShape {
  sheets: SheetShape[];
}
export interface DetectOpts {
  lexicon?: Lexicon;
  scanRows?: number;
}
