// The rows of the Excel sheet «ΤΙ ΣΗΜΑΙΝΕΙ».
//
// Purpose: `meaningRows(cols, opts)` = one row for each column of the table, in order: name, what it means, how it is
//   counted, what it does not count; and one row for the closing lines when a reader needs it.
//   `ownRowMeanings` = one row for each own row of the table: its name, the user's sentence and the formula in words.
// Does NOT: write the sheet (main/excelAnalysis.ts) or make column texts (the catalogue does).
// Owner layer: core/tableview (pure).
// Why: a reader who did not make the view must know what each number is. It takes `ColText[]`, so a column of any
//   source (also a column the user makes) fits.
// Covering test: test/tableview-print.test.ts.
import { PERIOD_LINE } from './columnsMeta';
import { notText } from './count';
import type { OwnCol } from './own/types';
import { rowNames, rowWords } from './ownrow/words';
import { pctHead, pctSentence } from './percent/words';
import type { ColText, CountWho, TableAnswer, TableDef } from './types';

/** The headings of the sheet. */
export const MEANING_HEADS = ['Στήλη', 'Τι σημαίνει', 'Πώς μετριέται', 'Δεν μετρά'];

/** What the table needs said. */
export interface MeaningOpts {
  /** The period has days after today. */
  future: boolean;
  /** A table of days that closes with total or mean lines. */
  dayEnds: boolean;
  /** The own columns of the table: they say only the sentence of the user and their formula. */
  own?: OwnCol[];
  /** Who the table counts: «Δεν μετρά» then does not say that the cadre are left out. */
  count?: CountWho;
}

/** One row of texts for each column, plus the closing lines. */
export function meaningRows(cols: ColText[], opts: MeaningOpts): string[][] {
  const own = new Map((opts.own ?? []).map((o) => [o.id, o]));
  const rows = cols.map((c) => {
    const mine = own.get(c.id);
    // `how` of an own column is its formula in words (own/fit.ts `ownText`), as «Τι σημαίνει» of the page shows it
    if (mine) return [c.name, mine.say ?? '', c.how, ''];
    // the sheet has no column for the other days: they go with the way of counting
    const how = [c.how, c.days, opts.future ? c.ahead : ''].filter(Boolean).join('. ');
    return [c.name, c.means, how, notText(c, opts.count)];
  });
  const oneDay = opts.dayEnds && cols.some((c) => c.shape === 'day');
  const ends = [oneDay ? PERIOD_LINE : '', opts.dayEnds && opts.future ? 'Μετρούν μόνο τις μέρες ως σήμερα' : '']
    .filter(Boolean)
    .join('. ');
  return ends ? [...rows, ['Γραμμές στο τέλος', ends, '', '']] : rows;
}

/** One line for each own row: «Άθροισμα» of which rows, in words. */
export function ownRowMeanings(def: Pick<TableDef, 'ownRows'>, a: Pick<TableAnswer, 'ownRows'>): string[][] {
  return (def.ownRows ?? []).flatMap((row) => {
    const made = a.ownRows?.find((r) => r.id === row.id);
    return made ? [[row.name, row.say ?? '', rowWords(row, rowNames(made)), '']] : [];
  });
}

/** One line for each column shown (also) as a percentage: what it is of. */
export function pctMeanings(def: TableDef, a: TableAnswer, cols: readonly ColText[]): string[][] {
  return def.cols.flatMap((id) => {
    const p = a.pct?.[id];
    const c = cols.find((x) => x.id === id);
    return p && c ? [[pctHead(c), pctSentence(p.of, cols), '', '']] : [];
  });
}
