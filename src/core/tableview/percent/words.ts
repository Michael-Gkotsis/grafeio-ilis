// The words of a percentage: what it is of.
//
// Purpose: `ofWords` (the menu), `pctSentence` («Τι σημαίνει», the Excel sheet of meanings).
// Does NOT: compute or lay out.
// Owner layer: core/tableview/percent (pure).
// Covering test: test/tableview-percent.test.ts.
import type { ColText } from '../types';
import type { PctOf } from './types';

const nameOf = (texts: readonly ColText[], id: string): string => texts.find((t) => t.id === id)?.name ?? id;

/** «από τη Δύναμη της ίδιας γραμμής» … */
export function pctFrom(of: PctOf, texts: readonly ColText[]): string {
  if (of === 'row') return 'από τη Δύναμη της ίδιας γραμμής';
  if (of === 'total') return 'από το σύνολο της στήλης';
  return 'από τη στήλη «' + nameOf(texts, of.col) + '» της ίδιας γραμμής';
}

export const pctSentence = (of: PctOf, texts: readonly ColText[]): string => 'Το ποσοστό είναι ' + pctFrom(of, texts);

/** The heading of the column of percentages: its own words, else «<ΟΝΟΜΑ> %». */
export const pctHead = (col: { name: string; pctName?: string }): string => col.pctName ?? col.name + ' %';
