// The rows that own rows are made from: every line of a table before `rows` and `hide` cut any.
//
// Purpose: `lineSources` (one office, soldiers and days) and `joinedSources` («Όλη η Μονάδα»).
// Does NOT: compute an own row (make.ts). Made only when the definition has `ownRows`.
// Owner layer: core/tableview/ownrow (pure).
// Why: a ratio cannot be added from its cells, so each line also carries its numerator and denominator.
// Covering test: test/tableview-own-row.test.ts.
import { membersCell } from '../cells';
import { ratioPair } from '../cataloguePeriod';
import type { ColDef } from '../colDef';
import type { Ctx } from '../ctx';
import type { Line } from '../rows';
import type { RowSource, RowSources, TableAnswer, TableDef, TRow } from '../types';

const ratiosOf = (c: Ctx, cols: ColDef[], line: Line): Pick<RowSource, 'ratios'> => {
  const ratio = cols.filter((col) => col.total === 'ratio');
  if (!ratio.length || !line.men.length) return {};
  return { ratios: Object.fromEntries(ratio.map((col) => [col.id, ratioPair(c, col, line.men)])) };
};

/** Everybody of the office: the source of the office line of «Όλη η Μονάδα» above soldiers with no group lines. */
function everyone(c: Ctx, cols: ColDef[], lines: Line[]): RowSource {
  const men = lines.flatMap((l) => l.men);
  const cells = cols.map((col) => (col.total === 'none' ? null : membersCell(c, col, men, 'total')));
  const row: TRow = { key: 'g:', label: 'Όλοι', kind: 'group', cells };
  return { key: row.key, label: row.label, cells, ...ratiosOf(c, cols, { row, men }) };
}

/** The sources of one office from all its lines (the cells are those of `cols`). */
export function lineSources(c: Ctx, def: TableDef, cols: ColDef[], lines: Line[]): RowSources {
  const rows = lines.map(
    (l): RowSource => ({
      key: l.row.key,
      label: l.row.label,
      cells: l.row.cells,
      ...ratiosOf(c, cols, l),
    }),
  );
  const whole = def.row.by === 'person' && !def.row.under;
  return { rows, ...(whole ? { all: everyone(c, cols, lines) } : {}) };
}

/** One office of «Όλη η Μονάδα», as merge.ts has it. */
interface Office {
  id: string;
  name: string;
  answer?: TableAnswer;
}

/**
 * The sources of «Όλη η Μονάδα»: the joined lines for days and offices, else the sources of each office with its id in
 * the keys, as the rows have it.
 * @param joined - the joined lines before `rows` and `hide`
 */
export function joinedSources(def: TableDef, parts: Office[], joined: TRow[]): RowSources {
  if (def.row.by === 'day' || def.row.by === 'office') {
    const ratios = new Map(parts.map((p) => [p.id, p.answer?.sources?.rows[0]?.ratios]));
    return {
      rows: joined.map((r) => {
        const own = def.row.by === 'office' ? ratios.get(r.key) : undefined;
        const cells = r.cells.slice(0, def.cols.length);
        return { key: r.key, label: r.label, cells, ...(own ? { ratios: own } : {}) };
      }),
    };
  }
  return {
    rows: parts.flatMap((p) => {
      const src = p.answer?.sources;
      if (!src) return [];
      const rows = src.rows.map((s) => ({
        ...s,
        key: p.id + '/' + s.key,
        label: s.key.startsWith('g:') ? p.name + ' · ' + s.label : s.label,
      }));
      return src.all ? [...rows, { ...src.all, key: p.id + '/g:', label: p.name }] : rows;
    }),
  };
}
