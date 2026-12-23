// A long table is drawn in steps: the first rows, then one button for more.
//
// Purpose: `firstDrawn` (how many rows are drawn at the start), `moreWords` (the text of the button) and `useDrawn`.
//   A turned table draws its rows as columns, in smaller steps.
// Does NOT: cut anything but the drawing: ticks, hidden rows, closing lines, the Excel and the counts use all rows.
// Owner layer: renderer/pages/tableview.
// Why: a year of seats is thousands of rows, too many for an Atom to draw at once.
// Covering test: test/tableview-long.test.ts.
import { useState } from 'react';
import type { Grid } from './grid';

/** The rows of one step (group lines count as rows). */
export const PAGE_ROWS = 300;

/** The columns of one step of a turned table: each is a whole line of cells. */
export const PAGE_COLS = 40;

/** The first rows drawn: one step, more when today is further down (the table opens at today). */
export function firstDrawn(rows: Grid['rows'], page = PAGE_ROWS): number {
  const today = rows.findIndex((r) => r.tag === 'today');
  return Math.max(1, Math.ceil((today + 1) / page)) * page;
}

/** «Δείξε κι άλλες 300 (από 3.193)»; the last step says the number that is left. */
export function moreWords(drawn: number, total: number, page = PAGE_ROWS): string {
  const n = Math.min(page, total - drawn);
  return (n === 1 ? 'Δείξε κι άλλη 1' : 'Δείξε κι άλλες ' + n) + ' (από ' + total.toLocaleString('el-GR') + ')';
}

/**
 * @param question - the table that is asked: a new one starts from the first step again
 * @param page - the rows of one step (`PAGE_COLS` for a turned table)
 * @returns how many rows to draw, and the function of the button
 */
export function useDrawn(question: string, rows: Grid['rows'], page = PAGE_ROWS): { drawn: number; more: () => void } {
  const [kept, setKept] = useState({ question, steps: 0 });
  const steps = kept.question === question ? kept.steps : 0;
  return {
    drawn: Math.min(rows.length, firstDrawn(rows, page) + steps * page),
    more: () => setKept({ question, steps: steps + 1 }),
  };
}
