// Which columns can be a percentage, of what, and why not.
//
// Purpose: `pctOffered`, `rowWhy`, `totalWhy`, `baseCols`, `defaultOf`, `usedPct` (the choices the table can show).
// Does NOT: compute (plan.ts) or draw.
// Owner layer: core/tableview/percent (pure).
// Why: the menu offers only what the engine computes, and both say no with the same words.
// Covering test: test/tableview-percent.test.ts.
import { fitsCount } from '../count';
import { isOwnId } from '../own/types';
import { fitsRow } from '../things/catalogue';
import type { ColText, CountWho, RowSpec, TableDef } from '../types';
import type { PctOf, PctSpec } from './types';

/** The column of the «Δύναμη» of a line, as the ready views use it. */
export const ROW_BASE = 'str.total';

/** Lines that are groups of records: a yes/no there is a count. */
const lines = (row: RowSpec): boolean => row.by !== 'person' && !(row.by === 'thing' && !row.fold);

/** A number that counts something: not words, a date, a mean or a percentage. */
function counts(t: ColText, row: RowSpec): boolean {
  if (isOwnId(t.id) || t.total !== 'count' || t.date || t.pct || t.signed) return false;
  if (!lines(row)) return t.val === 'num';
  return t.val !== 'text' || t.shape === 'fact';
}

/** Can the column `t` be shown as a percentage in a table with these rows? */
export const pctOffered = (t: ColText | undefined, row: RowSpec): boolean => !!t && counts(t, row) && fitsRow(t, row);

const DUTY = /^(pd\.|ps:|duty|seat\.)/;

/** Why the column cannot be a percentage of the «Δύναμη» of its line, or ''. */
export function rowWhy(t: ColText, row: RowSpec): string {
  if (row.by === 'person') return 'Η γραμμή είναι ένας στρατιώτης';
  if (row.by === 'thing' || t.of) return 'Οι γραμμές δεν έχουν Δύναμη';
  if (t.noCut) return 'Μετράει όσους είναι εκτός δύναμης';
  if ((t.shape === 'day' && t.val === 'set') || t.shape === 'fact') return '';
  return DUTY.test(t.id) ? 'Μετράει υπηρεσίες, όχι άτομα' : 'Δεν μετράει άτομα της γραμμής';
}

/** Why the column cannot be a percentage of its total, or ''. */
export function totalWhy(t: ColText, def: Pick<TableDef, 'row' | 'cmp'>): string {
  if (def.cmp?.by === 'period') return 'Οι περίοδοι δεν αθροίζονται';
  if (def.row.by === 'day' && t.shape === 'day' && t.overDays !== 'sum')
    return 'Δείχνει πόσοι κάθε μέρα, δεν αθροίζεται';
  return '';
}

/**
 * The columns a percentage of `colId` can be of.
 * @param all - «Όλη η Μονάδα»: a column of one office only is not offered
 */
export const baseCols = (texts: ColText[], row: RowSpec, colId: string, all = false, count?: CountWho): ColText[] =>
  texts.filter((t) => t.id !== colId && counts(t, row) && fitsRow(t, row) && fitsCount(t, count) && !(all && t.local));

/** What a new percentage of `t` is of: the «Δύναμη», else the total; null = only another column. */
export function defaultOf(def: Pick<TableDef, 'row' | 'cmp'>, t: ColText): 'row' | 'total' | null {
  if (!rowWhy(t, def.row)) return 'row';
  return totalWhy(t, def) ? null : 'total';
}

function fits(def: TableDef, t: ColText, of: PctOf, texts: ColText[], all: boolean): boolean {
  if (of === 'row') return !rowWhy(t, def.row) && texts.some((x) => x.id === ROW_BASE);
  if (of === 'total') return !totalWhy(t, def);
  return baseCols(texts, def.row, t.id, all, def.count).some((x) => x.id === of.col);
}

/** The percentages of the shown columns that this table can show, in the order of the columns. */
export function usedPct(def: TableDef, texts: ColText[], all = false): [string, PctSpec][] {
  const byId = new Map(texts.map((t) => [t.id, t]));
  return def.cols.flatMap((id): [string, PctSpec][] => {
    const spec = def.pct?.[id];
    const t = byId.get(id);
    return spec && pctOffered(t, def.row) && fits(def, t!, spec.of, texts, all) ? [[id, spec]] : [];
  });
}
