// The small charts of a matrix: one small column chart for each row, ALL on the same scale.
//
// Purpose: pure `smallScale` (the one scale: from 0, or from the smallest negative, up to the biggest cell of the cards
//   drawn) and `smallBars` (the rectangles of one card), `MAX_SMALL`.
// Does NOT: draw (ui/MatrixSmall.tsx) or fold: a row that does not fit is NOT hidden into «Άλλα», the screen says
//   how many cards it shows (`MAX_SMALL`), because the chart kit folds after four series and that would lie here.
// Owner layer: renderer/pages/analyses. Why: the same scale is the point (mockup c2): a room with a low bar is low
//   in every card, and the bars start at 0 like every other chart of the screen.
// Covering test: test/analyses-matrix.test.ts.
import type { Table } from '../../../../core/analytics/types';
import { round1 } from '../../../shared/ui/charts';

/** The most cards drawn. */
export const MAX_SMALL = 24;
/** The size of the plot of one card, in px. */
export const SMALL_W = 220;
export const SMALL_H = 90;

/** One bar of a card: the rectangle (px) and the column it stands for. */
export interface SmallBar {
  j: number;
  x: number;
  y: number;
  w: number;
  h: number;
  value: number;
}
/** The scale of all the cards: the smallest and the biggest value of the rows and columns drawn, with 0 inside. */
export function smallScale(t: Table, rows: number, cols: number): { lo: number; hi: number } {
  const values = t.cells.slice(0, rows).flatMap((r) => r.slice(0, cols));
  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  return { lo, hi: hi === lo ? lo + 1 : hi };
}
/** The bars of one card for `values` on scale `lo`…`hi`; `zero` is the y of the baseline. */
export function smallBars(values: number[], lo: number, hi: number): { bars: SmallBar[]; zero: number } {
  const top = 6;
  const bottom = SMALL_H - 4;
  const y = (v: number): number => round1(bottom - ((v - lo) / (hi - lo)) * (bottom - top));
  const zero = y(0);
  const slot = SMALL_W / Math.max(1, values.length);
  const w = round1(Math.max(2, slot * 0.7));
  const bars = values.map((value, j) => {
    const at = y(value);
    return {
      j,
      x: round1(j * slot + (slot - w) / 2),
      y: Math.min(at, zero),
      w,
      h: round1(Math.max(1, Math.abs(zero - at))),
      value,
    };
  });
  return { bars, zero };
}
