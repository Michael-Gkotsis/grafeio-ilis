// The shapes of «Ποσοστό»: how a column is shown also (or only) as a percentage.
//
// Purpose: `PctSpec` (the choice stored in `TableDef.pct`) and `PctAnswer` (the percentages of an answer).
// Does NOT: read, compute or draw them.
// Owner layer: core/tableview/percent (pure).
// Why: the field is optional and additive: an older version ignores it and shows the number.
// Covering test: test/tableview-percent.test.ts.

/** What the number is a percentage of: the «Δύναμη» of its line, the total of its column or another column. */
export type PctOf = 'row' | 'total' | { col: string };
/** The percentage in place of the number, or next to it. */
export type PctShow = 'pct' | 'both';

export interface PctSpec {
  show: PctShow;
  of: PctOf;
}

/** One percentage (times 100) and the number it is a percentage of; null = no value. */
export interface PctCell {
  v: number | null;
  den: number | null;
}

/** The percentages of one column, next to its numbers. */
export interface PctAnswer extends PctSpec {
  /** By row key. */
  rows: Record<string, PctCell>;
  /** By the key of the closing line (`EndKey`). */
  ends: Partial<Record<string, PctCell>>;
  /** By own row id (only rows that add their rows). */
  own: Record<string, PctCell>;
  /** A comparison of two: second minus first, in points. */
  diff?: number | null;
}
