// «Σε κομμάτια»: the strength of a group as its present, prevented and absent soldiers.
//
// Purpose: `partsOf` = the three parts of each row, or null when the numbers do not add up to the whole; `overlaps`.
// Does NOT: invent a part from a number it was not asked for.
// Owner layer: renderer/pages/tableview (pure).
// Why: a stacked column that does not add up would lie, so the sum is checked on every row of the answer.
// Covering test: test/tableview-chart.test.ts.
import type { TableDef } from '../../../../core/tableview';
import type { ChartBar, ChartNumber } from './chartNumbers';
import type { Grid } from './grid';

/** The whole and its parts (str.present = str.total − str.away − str.kol). */
const WHOLE = 'str.total';
const PARTS = ['str.present', 'str.kol', 'str.away'] as const;

/** One of the parts. */
export interface ChartPart {
  id: string;
  name: string;
}

/** The parts of the rows of `bars` (in table order), only when the whole is shown and every row adds up. */
export function partsOf(
  def: TableDef,
  grid: Grid,
  col: string,
  bars: ChartBar[],
): { parts: ChartPart[]; rows: (ChartBar & { parts: ChartNumber[] })[] } | null {
  if (col !== WHOLE || ![WHOLE, ...PARTS].every((id) => def.cols.includes(id))) return null;
  const at = PARTS.map((id) => grid.cols.findIndex((c) => c.id === id));
  if (at.includes(-1)) return null;
  const cells = new Map([...grid.rows, ...(grid.mine ?? [])].map((r) => [r.key, r.cells]));
  const rows = bars.map((bar) => ({
    ...bar,
    parts: at.map((i) => {
      const c = cells.get(bar.key)?.[i];
      return { value: typeof c?.value === 'number' ? c.value : null, text: c?.text ?? '—', press: !!c?.press };
    }),
  }));
  const adds = rows.every(
    (r) => r.value !== null && r.parts.every((p) => p.value !== null) && r.value === sum(r.parts),
  );
  return adds ? { parts: at.map((i, k) => ({ id: PARTS[k], name: grid.cols[i].name })), rows } : null;
}

/** True when «Δύναμη» stands beside one of its parts: adding them would count the same men twice. */
export const overlaps = (ids: string[]): boolean => ids.includes(WHOLE) && PARTS.some((p) => ids.includes(p));

const sum = (parts: ChartNumber[]): number => parts.reduce((t, p) => t + (p.value ?? 0), 0);
