// The axis of the dot plot: from 0, or from near the smallest value when the user asks for it.
//
// Purpose: `dotsDomain(values, unit, near)` gives the ticks and the bottom of the axis, and `from` = the bottom when it is not 0
//   (the chart then writes «από 80%»).
// Does NOT: draw or decide the switch (the page keeps it).
// Owner layer: renderer/shared/ui/charts/model. Why: Michael Q5: dots start from 0 by default, so a small change never looks big;
//   a near scale is a choice, and the axis says where it starts.
// Covering test: test/analyses-chart-kinds.test.ts.
import { lineDomain, niceTicks, type Ticks } from './scale';

/** The axis of a dot plot and its start when it is not 0. */
export interface DotsAxis extends Ticks {
  /** The start of the axis when it is NOT 0 (a near scale); undefined for an axis from 0. */
  from?: number;
}

/**
 * @param values - every dot of the plot
 * @param unit - the text after a number; '%' keeps the 0-100 domain of the lines
 * @param near - true = the axis starts a little under the smallest value (never under 0)
 */
export function dotsDomain(values: number[], unit = '', near = false): DotsAxis {
  const all = values.filter((v) => Number.isFinite(v));
  if (!near || all.length === 0) return lineDomain(all.length ? all : [0], unit);
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const span = hi - lo;
  // why: the step is a power of ten of the spread, so «80» to «95» starts at 70 or 80, never at 79,4
  const mag = 10 ** Math.floor(Math.log10(span || Math.abs(hi) || 1));
  const min = Math.max(0, Math.floor((lo - (span || mag) * 0.5) / mag) * mag);
  const ticks = niceTicks(unit === '%' ? Math.min(100, hi) : hi, 4, min);
  return min > 0 ? { ...ticks, from: min } : ticks;
}
