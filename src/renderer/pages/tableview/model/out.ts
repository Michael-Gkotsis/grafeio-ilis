// The sheet of the table as it leaves the screen: «Αποθήκευση σε Excel» and «Εκτύπωση».
//
// Purpose: `outSheet` = the sheet of sheet.ts plus what a reader needs who did not make the view (the moment of the data,
//   the filters and hidden rows in the words of the page, the look of decimals) and, for Excel, «ΤΙ ΣΗΜΑΙΝΕΙ».
// Does NOT: write a file (main) or count anything.
// Owner layer: renderer/pages/tableview (pure).
// Covering test: test/tableview-print.test.ts.
import { countLine, type ColText, type TableAnswer, type TableDef } from '../../../../core/tableview';
import { meaningRows, ownRowMeanings, pctMeanings } from '../../../../core/tableview/meanings';
import type { AppState } from '../../../../shared/domain';
import type { AnalysisSheet } from '../../../../shared/ipc/analysis';
import { condWords } from '../../../features/table-conds';
import { countWords, spanWords, type GCell, type Grid } from './grid';
import { expandPct } from './pctGrid';
import { sheetOf } from './sheet';
import { PER_WORDS } from './splitGrid';
import { asOfText, type Moment } from './words';

/** What the sheet is made from. */
export interface OutInput {
  title: string;
  state: AppState;
  def: TableDef;
  answer: TableAnswer;
  moment: Moment;
  grid: Grid;
  cols: ColText[];
}

/** The filters in the words of the bar, or '' with none. */
export function filterLine(state: AppState, def: TableDef, a: TableAnswer): string {
  const words = [def.who, def.rows].flatMap((groups) => {
    const text = (groups ?? []).map((g) => g.map((c) => condWords(state, c, a.ref, def)).join(' και ')).join(' ή ');
    return text ? [text] : [];
  });
  return words.length ? 'Φίλτρα: ' + words.join(' · ') : '';
}

/**
 * The Excel format of a number that reads as the page writes it: its decimals, «%» (the value is already times 100),
 * thousands and a sign; '' = general. An own column always says its format, also a whole number.
 */
export function formatOf(c: GCell, own = false): string {
  if (typeof c.value !== 'number') return '';
  const dec = /,(\d+)/.exec(c.text)?.[1].length ?? 0;
  const pct = c.text.endsWith('%') ? '"%"' : '';
  const signed = c.text.startsWith('+') || c.text.startsWith('−');
  const grouped = c.text.includes('.') || (!own && dec > 0) || (signed && !own);
  if (!own && !dec && !pct && !signed && !grouped) return '';
  const b = (grouped ? '#,##0' : '0') + (dec ? '.' + '0'.repeat(dec) : '') + pct;
  return signed ? '"+"' + b + ';"−"' + b + ';' + b : b;
}

// the same shape as the sheet, with each cell replaced by its format
function formatsOf(g: Grid, turned: boolean): Pick<AnalysisSheet, 'formats' | 'totalFormats'> {
  const as = (c: GCell, i: number): GCell => ({
    ...c,
    value: null,
    asText: undefined,
    text: c.asText ? '' : formatOf(c, c.dec !== undefined || !!g.cols[i].own),
  });
  const f = sheetOf(
    '',
    {
      ...g,
      rows: g.rows.map((r) => ({ ...r, cells: r.cells.map(as) })),
      ...(g.mine ? { mine: g.mine.map((r) => ({ ...r, cells: r.cells.map(as) })) } : {}),
      ends: g.ends.map((e) => ({ ...e, cells: e.cells.map(as) })),
      ...(g.diff ? { diff: g.diff.map(as) } : {}),
    },
    turned,
    '',
  );
  // the first column is words (row names), never a number
  const blank = (row: (string | number)[]) => row.map((v, i) => (i ? String(v) : ''));
  return { formats: f.rows.map(blank), ...(f.total ? { totalFormats: blank(f.total) } : {}) };
}

/** What the step columns are, and the engine's note; the sheet has no heading over them. */
function splitLines(def: TableDef, cols: ColText[], a: TableAnswer): string[] {
  const split = a.split;
  const name = split && cols.find((c) => c.id === split.col)?.name;
  const mean = !!split && !!a.averaged?.includes(split.col);
  return [
    ...(name && def.split ? ['Στήλες ' + PER_WORDS[def.split.step] + ': ' + name + (mean ? ' (μέσος όρος)' : '')] : []),
    ...(a.note ? [a.note] : []),
  ];
}

/** The sheet of the table; `meanings` = the Excel file, without = the printout. */
export function outSheet(x: OutInput, meanings: boolean): AnalysisSheet {
  const { def, answer } = x;
  const grid = expandPct(x.grid);
  const filters = filterLine(x.state, def, answer);
  return {
    ...sheetOf(x.title, grid, !!def.turned, spanWords(answer)),
    ...formatsOf(grid, !!def.turned),
    notes: [
      asOfText(x.moment),
      ...(def.count ? [countLine(def.count)] : []),
      ...(filters ? [filters] : []),
      ...(answer.shown ? [countWords(def, answer)] : []),
      ...splitLines(def, x.cols, answer),
    ],
    ...(meanings
      ? {
          meanings: [
            ...meaningRows(x.cols, {
              future: answer.to > x.moment.today,
              dayEnds: def.row.by === 'day' && answer.ends.length > 0,
              own: def.own,
              count: def.count,
            }),
            ...ownRowMeanings(def, answer),
            ...pctMeanings(def, answer, x.cols),
          ],
        }
      : {}),
  };
}
