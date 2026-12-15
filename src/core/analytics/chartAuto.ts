// The chart «Αναλύσεις» draws for the choice 'auto'.
//
// Purpose: `chartAuto(query)`.
// Does NOT: draw (renderer/pages/analyses) or read data.
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: apart from saved.ts, because it reads the fields of the sources (the whole engine): saved.ts is read by the
//   commands, which are in the renderer's first chunk, so it must stay small.
// Covering test: test/analytics-saved.test.ts.
import { fieldIn, SOURCES } from './sources';
import type { ChartKind, DateBy, Query } from './types';

/**
 * The chart the screen draws for 'auto': no group = tiles; two groups = table; one group by a date cut by day, week
 * or month = line; one group by weekday or anything else = bars.
 */
export function chartAuto(q: Query): Exclude<ChartKind, 'auto'> {
  const by = q.by || [];
  if (by.length === 0) return 'tiles';
  if (by.length > 1) return 'table';
  const d = by[0];
  const src = SOURCES[q.source];
  const def = src && typeof d.field === 'string' ? fieldIn(src, d.field) : undefined;
  const cut: DateBy = d.by ?? 'day';
  return def?.type === 'date' && cut !== 'weekday' ? 'line' : 'bars';
}
