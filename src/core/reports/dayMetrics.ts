// Every day column of «Αναλύσεις» as a measure of «Πίνακας με αριθμούς», with the id `x:<column id>`.
//
// Purpose: `dayMetricsOf(state)` = the extra measures; `SAME_AS_OLD` = the columns whose number an old measure gives.
// Does NOT: count anything on its own (the column does, core/tableview) or look a measure up (formMetrics.ts).
// Owner layer: core/reports (pure: no fs, no Electron, no React); imports core/tableview.
// Why: a form can write every number of a day, and it is the number of the cell of «Αναλύσεις» for the same day and
//   moment. Only the measure that is asked for is computed.
// Covering test: test/day-metrics.test.ts.
import type { AppState } from '../model/state';
import { catalogueOf, colById } from '../tableview/catalogue';
import type { ColDef } from '../tableview/colDef';
import { Ctx, DayCtx } from '../tableview/ctx';
import { G, type FormMetric, type MetricValue } from './metricDefs';
import { metricOf } from './metricLookup';
import { memo, type VCtx, type VSet } from './valueCtx';
import { DAY_PREFIX } from './valueRows';

/**
 * The columns with no measure of their own because an old measure gives the same number under another id: the column (an
 * id ending «:» = every column of that family), the old measure, why. A column with the id of an old measure is left out
 * too (no row here).
 */
export const SAME_AS_OLD: readonly (readonly [col: string, old: string, why: string])[] = [
  ['wp.with', 'w.with', 'the soldiers with a weapon number'],
  ['wp.in', 'w.in', 'the soldiers with a number whose weapon is not out'],
  ['wp.without', 'w.without', 'the same filter of the weapon page'],
  ['wp.unarmed', 'w.unarmed', 'the same filter of the weapon page'],
  ['wp.dup', 'w.dup', 'the same filter of the weapon page'],
  ['wp.noseat', 'w.noseat', 'the same test'],
  ['wp.return', 'w.return', 'the same filter of the weapon page'],
  ['wt:', 'w.type:', 'the weapons of one type'],
];

export const sameAsOld = (s: AppState, colId: string): boolean =>
  !!metricOf(s, colId) || SAME_AS_OLD.some(([col]) => (col.endsWith(':') ? colId.startsWith(col) : colId === col));

/** The group of a section; a section with no old group of the same meaning keeps its own name. */
const GROUP_OF: Readonly<Record<string, string>> = {
  Δύναμη: G.str,
  Υπηρεσίες: G.duty,
  Καταστάσεις: G.st,
  Ιατρικά: G.med,
  Αιτήσεις: G.req,
  Έξοδοι: G.out,
  'Κωλυόμενοι με δήλωση': G.kol,
  Στελέχη: G.cadre,
  Οπλισμός: G.w,
};
const groupOf = (col: ColDef): string => (col.id.startsWith('hk.') ? G.hk : (GROUP_OF[col.section] ?? col.section));

/** The one day of the measuring context, as a day of a question of «Αναλύσεις» at the same moment. */
const dayOf = (c: VCtx): DayCtx =>
  memo(c, 'dayColumns', () => {
    const ctx = new Ctx(c.raw, { ok: true, from: c.d, to: c.d, ref: c.d }, { today: c.today, now: c.at });
    return new DayCtx(ctx, c.d, c);
  });

function numberOf(c: VCtx, id: string): MetricValue {
  const col = colById(c.raw, id);
  if (!col?.day) return null;
  const v = col.day(dayOf(c));
  return 'set' in v ? (new Set([...v.set].map((pid) => 'p' + pid)) as VSet) : v.num;
}

const metricOfColumn = (col: ColDef): FormMetric => ({
  id: DAY_PREFIX + col.id,
  label: col.name,
  group: groupOf(col),
  kind: col.val === 'set' ? 'set' : 'num',
  tip: col.means,
  fn: (c) => numberOf(c, col.id),
});

const made = new WeakMap<ColDef[], FormMetric[]>();

/** The extra measures for this state. */
export function dayMetricsOf(s: AppState): FormMetric[] {
  const cols = catalogueOf(s);
  let list = made.get(cols);
  if (!list) {
    list = cols
      .filter((col) => col.day && col.shape === 'day' && col.rows.includes('day') && !sameAsOld(s, col.id))
      .map(metricOfColumn);
    made.set(cols, list);
  }
  return list;
}
