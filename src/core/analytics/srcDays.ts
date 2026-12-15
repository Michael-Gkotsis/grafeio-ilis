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
import { DAY_FIELDS, eachDay, type Built, type Ctx, type Source } from './srcCommon';
import type { FactRow, FieldDef, Filter, Query, Val } from './types';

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
      ...c.day(d),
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
        v: { ...c.day(d), paper: 'Εκτύπωση ΦΡΟΥΡΑΣ', at: at || null },
      }),
    );
  const hd = Object.keys(c.s.hd || {})
    .filter(inRange)
    .map(
      (d): FactRow => ({
        id: 'hd|' + d,
        office: '',
        v: { ...c.day(d), paper: 'Ημερήσια Διαταγή', at: null },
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

/** What one filter list asks of the metrics: the labels, the ids and the groups (`is` / `oneOf` on `metric`, `metricId`, `group`). */
interface Want {
  label: string[];
  id: string[];
  group: string[];
}
const wantOf = (filters: Filter[] | undefined): Want => {
  const pick = (field: string): string[] =>
    (filters || []).flatMap((f) =>
      f.field !== field ? [] : f.op === 'is' ? [String(f.value)] : f.op === 'oneOf' ? f.values.map(String) : [],
    );
  return { label: pick('metric'), id: pick('metricId'), group: pick('group') };
};
const asks = (w: Want): boolean => w.label.length + w.id.length + w.group.length > 0;
/**
 * The metrics a query asks for, as alternatives: a metric is built when it suits ANY of them. The filters of the query
 * are one alternative; with none, an own measure whose BOTH parts ask for metrics gives one alternative for each part
 * (L25.7: «Ένοπλοι ÷ Σε δύναμη» builds those two metrics only). No alternative = the query asks for none.
 */
export function wantedMetrics(q: Query): Want[] {
  const top = wantOf(q.filters);
  if (asks(top)) return [top];
  const m = q.measure;
  if (m.kind !== 'formula') return [];
  const parts = [wantOf(m.a.only), wantOf(m.b.only)];
  return parts.every(asks) ? parts : [];
}
const suits = (w: Want, m: { id: string; label: string; group: string }): boolean =>
  (!w.label.length || w.label.includes(m.label)) &&
  (!w.id.length || w.id.includes(m.id)) &&
  (!w.group.length || w.group.includes(m.group));
function buildMetrics(c: Ctx, q: Query): Built {
  const want = wantedMetrics(q);
  const list = metricsOf(c.s).filter((m) => !want.length || want.some((w) => suits(w, m)));
  const rows: FactRow[] = eachDay(c.range).flatMap((d) => {
    const ctx = vctx(c.s, d, 720, '0000-00-00'); // noon of the day, never "now": the number is the day's own
    return list.map((m): FactRow => {
      const r = m.fn(ctx);
      return {
        id: d + '|' + m.id,
        office: '',
        v: {
          ...c.day(d),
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
    return wantedMetrics(q).length === 0
      ? 'Διάλεξε ποια μεγέθη θες (φίλτρο «Μέγεθος», «Κωδικός μεγέθους» ή «Ομάδα μεγεθών»).'
      : tooLong(q);
  },
  build: buildMetrics,
};
