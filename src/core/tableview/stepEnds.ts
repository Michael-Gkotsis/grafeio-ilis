// The closing lines of a table of weeks or months.
//
// Purpose: `closingCells` = «Σύνολο» (the whole period, from its days), `stepEnds` = all closing lines with their words.
// Does NOT: make the steps (steps.ts).
// Owner layer: core/tableview (pure).
// Why: «Σύνολο» is never a mean of means: it is made from the days again. The other lines are per step.
// Covering test: test/tableview-time.test.ts.
import { defaultEnds, END_LABEL, foldColumn } from './ends';
import { combineDays, roundMean, type OverDays } from './overDays';
import type { CellV, EndKey, TableAnswer, TableDef, TRow } from './types';

/** The «Σύνολο» of each column over the days of the lines that stay. */
export function closingCells(rows: TRow[], days: TRow[], rules: OverDays[]): CellV[] {
  if (!rows.length) return rules.map(() => null);
  return rules.map((rule, i) =>
    roundMean(
      combineDays(
        days.map((r) => r.cells[i] ?? null),
        rule,
      ),
    ),
  );
}

const STEP_WORDS = {
  week: ['εβδομάδας', 'εβδομάδων', 'εβδομάδα', 'εβδομάδες'],
  month: ['μήνα', 'μηνών', 'μήνας', 'μήνες'],
};

/**
 * The closing lines, and how many lines they fold (`endDays`, as for days: the own columns read it).
 * @param total - the cells of «Σύνολο»
 * @param upTo - the period holds today and later steps: the lines fold up to today and say so
 */
export function stepEnds(
  def: TableDef,
  rows: TRow[],
  total: CellV[],
  upTo: boolean,
): Pick<TableAnswer, 'ends' | 'endDays'> {
  const used = upTo ? rows.filter((r) => !r.future) : rows;
  const n = used.length;
  const words = STEP_WORDS[def.row.by === 'day' && def.row.step ? def.row.step : 'week'];
  const label = (key: EndKey): string => {
    if (key === 'mean')
      return upTo
        ? `Μέσος όρος ως σήμερα (${n} ${n === 1 ? words[2] : words[3]})`
        : `Μέσος όρος ${n} ${n === 1 ? words[0] : words[1]}`;
    return upTo ? END_LABEL[key] + ' ως σήμερα' : END_LABEL[key];
  };
  const ends = defaultEnds(def).map((key) => ({
    key,
    label: label(key),
    cells:
      key === 'total'
        ? total
        : def.cols.map((_, i) =>
            foldColumn(
              used.map((r) => r.cells[i]),
              key,
            ),
          ),
  }));
  return { ends, endDays: n };
}
