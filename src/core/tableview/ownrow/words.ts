// An own row in Greek words.
//
// Purpose: `rowWords` (the formula with the names of the rows), `rowCellText` (a number of an own row), `rowTrial`
//   (each column with its numbers in the formula), `rowKeyName` / `rowNames` (what to call a row by its key).
// Does NOT: compute anything.
// Owner layer: core/tableview/ownrow (pure).
// Why: «Τι σημαίνει» and the trial of the screen must show what the engine computes.
// Covering test: test/tableview-own-row.test.ts.
import { diffText, fmtCell, fmtDayName, fmtNum, NONE } from '../fmt';
import { colsIn } from '../own/walk';
import { formulaWords, workWords } from '../own/words';
import type { CellFmt, CellV, ColText, OwnRowAnswer, TableDef } from '../types';
import type { OwnRow } from './types';

const GONE_ROW = 'γραμμή που δεν υπάρχει';
const LARGEST = 'Μεγαλύτερο';

/** A row by its key alone: a day by its date; anything else that is not in the table has no name left. */
export const rowKeyName = (key: string): string => (/^\d{4}-\d{2}-\d{2}$/.test(key) ? fmtDayName(key) : GONE_ROW);

/** The names of the rows of an own row, also of those the table does not have. */
export function rowNames(a: Pick<OwnRowAnswer, 'parts' | 'missing'>): Map<string, string> {
  return new Map([
    ...a.parts.map((p): [string, string] => [p.key, /^\d{4}-/.test(p.key) ? rowKeyName(p.key) : p.label]),
    ...(a.missing ?? []).map((key): [string, string] => [key, rowKeyName(key)]),
  ]);
}

/** What the screen says for an own row with `overlap`. */
export const OVERLAP_NOTE = 'Κάποιοι μετρούν δύο φορές: μια γραμμή της είναι μέρος μιας άλλης';

/** A number of an own row as the table writes it. */
export const rowCellText = (v: CellV, f: CellFmt): string =>
  f.points ? diffText(v, f.dec, true) : fmtCell(v, f.dec, f.signed, f.pct);

/**
 * The formula of an own row with the names of its rows («1ος Λόχος + 2ος Λόχος»).
 * @param names - the label of each row, by key
 */
export function rowWords(row: Pick<OwnRow, 'kind' | 'f'>, names: ReadonlyMap<string, string>): string {
  const texts = colsIn(row.f).map((id) => ({ id, name: names.get(id) ?? GONE_ROW }));
  if (row.kind === 'max') return LARGEST + ' (' + texts.map((t) => t.name).join(', ') + ')';
  return formulaWords(row.f, texts);
}

/** One column of an own row: its name, the numbers in the formula and the result. */
export interface RowTrialLine {
  col: string;
  name: string;
  work: string;
  result: string;
}

function work(row: OwnRow, a: OwnRowAnswer, def: TableDef, texts: ColText[], at: number): string {
  const id = def.cols[at];
  const dec = a.fmt[at].dec;
  const values = colsIn(row.f).map((key) => a.parts.find((p) => p.key === key)?.cells[at] ?? null);
  if (a.adds) {
    const own = def.own?.find((c) => c.id === id);
    if (own) return workWords(own.f, texts, a.nums ?? {});
    const pair = a.ratios?.[id];
    if (pair) return fmtNum(pair[0]) + ' ÷ ' + fmtNum(pair[1]);
    return values
      .filter((v) => v !== null)
      .map((v) => fmtCell(v, dec))
      .join(' + ');
  }
  const col = def.own?.find((c) => c.id === id) ?? texts.find((t) => t.id === id);
  const shown = (v: CellV) => (typeof v === 'number' ? fmtNum(v, col?.dec ?? 0) : NONE);
  if (row.kind === 'max') return LARGEST + ' (' + values.map(shown).join(', ') + ')';
  const keys = colsIn(row.f);
  return workWords(
    row.f,
    keys.map((key) => ({ id: key, dec: col?.dec ?? 0 })),
    Object.fromEntries(keys.map((key, i) => [key, values[i]])),
  );
}

/**
 * The trial of an own row: «Σε απόσπαση: 6 + 13 = 19», one line for each column that has a number.
 * @param def - the table of the answer
 * @param texts - the columns of the catalogue
 */
export function rowTrial(row: OwnRow, a: OwnRowAnswer, def: TableDef, texts: ColText[]): RowTrialLine[] {
  return def.cols.flatMap((id, at) => {
    if (a.cells[at] === null) return [];
    const name = (def.own?.find((c) => c.id === id) ?? texts.find((t) => t.id === id))?.name ?? id;
    return [{ col: id, name, work: work(row, a, def, texts, at), result: rowCellText(a.cells[at], a.fmt[at]) }];
  });
}
