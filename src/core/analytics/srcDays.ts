// The sources that are one row per day: «ΗΚΑΙ», «Χαρτιά» and «Μεγέθη της μέρας».
//
// Purpose: `HKAI`, `PAPERS`, `METRICS`.
// Does NOT: count anything on its own: every ΗΚΑΙ number is one of `hkaiCounts` (through `daySeries`) and every
//   «μέγεθος» is a measure of the catalogue of «Πίνακας με αριθμούς» (`metricsOf`).
// Owner layer: core/analytics (pure: no fs, no Electron, no React); imports core/facts, core/reports.
// Why: the numbers of a day are the app's own, so «Αναλύσεις» and the ΗΚΑΙ never disagree. A «μέγεθος» of the kind
//   «σύνολο ατόμων» keeps the people behind its number in `FactRow.members`, for the drill.
// Covering tests: test/analytics-query.test.ts.
import { addDays, daysBetween } from '../lib/dates';
import { daySeries } from '../facts/daySeries';
import { metricsOf } from '../reports/metrics';
import { vctx } from '../reports/valueCtx';
import { DAY_FIELDS, dayFacts, eachDay, type Built, type Ctx, type Source } from './srcCommon';
import type { FactRow, FieldDef, Query, Val } from './types';

const F = (key: string, label: string, type: FieldDef['type']): FieldDef => ({ key, label, type });
/** The most days a per-day count source answers at once (one `hkaiCounts` per day is the cost). */
export const MAX_COUNT_DAYS = 400;

const tooLong = (q: Query): string | null =>
  daysBetween(q.range.from, q.range.to) > MAX_COUNT_DAYS
    ? 'Για αυτή την πηγή το διάστημα μπορεί να έχει ως ' + MAX_COUNT_DAYS + ' μέρες.'
    : null;
function buildHkai(c: Ctx): Built {
  const series = daySeries(c.s, c.range.from, c.range.to);
  const cellKeys = Object.keys(series.cells);
  const rows = Array.from({ length: series.n }, (_, i): FactRow => {
    const d = addDays(series.from, i);
    const v: Record<string, Val> = {
      ...dayFacts(c.s, d),
      total: series.total[i],
      apo: series.apo[i],
      kol: series.kol[i],
      avail: series.avail[i],
      guardsN: series.guardsN[i],
      manual: !!c.s.hkaiManual[d],
      train: !!(c.s.nightTraining[d] || c.s.dayPlan?.[d]?.train),
      customPlan: !!c.s.dayPlan?.[d],
    };
    for (const k of cellKeys) v['cell:' + k] = series.cells[k][i];
    return { id: d, office: '', v };
  });
  return {
    rows,
    extra: cellKeys.map((k) => F('cell:' + k, 'ΗΚΑΙ γραμμή ' + k.replace('|', ' στήλη '), 'num')),
  };
}
/** ΗΚΑΙ: one row per day with the five numbers and every non-zero cell (`cell:<row>|<column>`). */
export const HKAI: Source = {
  id: 'hkai',
  label: 'ΗΚΑΙ ανά μέρα',
  fields: [
    ...DAY_FIELDS,
    F('total', 'Δύναμη', 'num'),
    F('apo', 'Απόντες', 'num'),
    F('kol', 'Κωλυόμενοι', 'num'),
    F('avail', 'Διαθέσιμοι', 'num'),
    F('guardsN', 'Άτομα σε υπηρεσία', 'num'),
    F('manual', 'Με στοιχεία στο χέρι', 'bool'),
    F('train', 'Νυχτερινή εκπαίδευση', 'bool'),
    F('customPlan', 'Με δικές του ώρες', 'bool'),
  ],
  dynPrefix: 'cell:',
  check: (q) => tooLong(q),
  build: buildHkai,
};

function buildPapers(c: Ctx): Built {
  const inRange = (d: string) => d >= c.range.from && d <= c.range.to;
  const printed = Object.entries(c.s.printed)
    .filter(([d]) => inRange(d))
    .map(
      ([d, at]): FactRow => ({
        id: 'printed|' + d,
        office: '',
        v: { ...dayFacts(c.s, d), paper: 'Εκτύπωση ΦΡΟΥΡΑΣ', at: at || null },
      }),
    );
  const hd = Object.keys(c.s.hd || {})
    .filter(inRange)
    .map(
      (d): FactRow => ({
        id: 'hd|' + d,
        office: '',
        v: { ...dayFacts(c.s, d), paper: 'Ημερήσια Διαταγή', at: null },
      }),
    );
  return { rows: [...printed, ...hd] };
}
/** Papers: one row per printed ΦΡΟΥΡΑ and per Ημερήσια Διαταγή made on a day of the range. */
export const PAPERS: Source = {
  id: 'papers',
  label: 'Χαρτιά της μέρας',
  fields: [...DAY_FIELDS, F('paper', 'Χαρτί', 'cat'), F('at', 'Πότε βγήκε', 'cat')],
  build: buildPapers,
};

/** The ids of the metrics a query asks for: the `is`/`oneOf` filters on `metric` (label) or `metricId`, else on `group`. */
function wantedMetrics(q: Query): { label: string[]; id: string[]; group: string[] } {
  const pick = (field: string): string[] =>
    (q.filters || []).flatMap((f) =>
      f.field !== field ? [] : f.op === 'is' ? [String(f.value)] : f.op === 'oneOf' ? f.values.map(String) : [],
    );
  return { label: pick('metric'), id: pick('metricId'), group: pick('group') };
}
function buildMetrics(c: Ctx, q: Query): Built {
  const want = wantedMetrics(q);
  const list = metricsOf(c.s).filter(
    (m) =>
      (!want.label.length || want.label.includes(m.label)) &&
      (!want.id.length || want.id.includes(m.id)) &&
      (!want.group.length || want.group.includes(m.group)),
  );
  const rows: FactRow[] = eachDay(c.range).flatMap((d) => {
    const ctx = vctx(c.s, d, 720, '0000-00-00'); // noon of the day, never "now": the number is the day's own
    return list.map((m): FactRow => {
      const r = m.fn(ctx);
      return {
        id: d + '|' + m.id,
        office: '',
        v: {
          ...dayFacts(c.s, d),
          metric: m.label,
          metricId: m.id,
          group: m.group,
          value: typeof r === 'number' ? r : r.size,
        },
        ...(typeof r === 'number' ? {} : { members: [...r].map((k) => k.slice(0, 1) + ':' + k.slice(1)) }),
      };
    });
  });
  return { rows };
}
/**
 * Day numbers of the catalogue of «Πίνακας με αριθμούς»: one row per day per measure; `value` is the number. A query
 * must name the measures (an `is`/`oneOf` filter on `metric`, `metricId` or `group`) and at most `MAX_COUNT_DAYS`
 * days, else there are no rows: the whole catalogue for a year is too slow for the target PC.
 */
export const METRICS: Source = {
  id: 'metrics',
  label: 'Μεγέθη της μέρας',
  fields: [
    ...DAY_FIELDS,
    F('metric', 'Μέγεθος', 'cat'),
    F('metricId', 'Κωδικός μεγέθους', 'cat'),
    F('group', 'Ομάδα μεγεθών', 'cat'),
    F('value', 'Τιμή', 'num'),
  ],
  check: (q) => {
    const w = wantedMetrics(q);
    return w.label.length + w.id.length + w.group.length === 0
      ? 'Διάλεξε ποια μεγέθη θες (φίλτρο «Μέγεθος», «Κωδικός μεγέθους» ή «Ομάδα μεγεθών»).'
      : tooLong(q);
  },
  build: buildMetrics,
};
