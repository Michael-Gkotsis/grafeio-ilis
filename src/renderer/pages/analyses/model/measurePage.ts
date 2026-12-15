// The numbers and words of the page of ONE measure (mockup A2), made from the kept answers.
//
// Purpose: pure `pageData(def, range, answers, opts)` gives what the page draws: the facts, the compare line aligned on the
//   same days, the limit, the blue sentence, «Αλλαγή από την 1η του μήνα», «Γιατί / Πού άλλαξε» and the bars by the split.
// Does NOT: ask the worker (useMeasureData.ts) or draw (ui/Measure*.tsx).
// Owner layer: renderer/pages/analyses. Why: the big chart and the small card use the same rules (`domainOf`, from 0, a
//   percent 0–100); the bars of a percent measure are on a 0–100 scale and the ones under the limit are marked; a part that is
//   not answered gives `null`, never a zero.
// Covering test: test/analyses-home.test.ts.
import type { MeasureDef } from '../../../../core/analytics/defs';
import { SOURCES, fieldIn } from '../../../../core/analytics/sources';
import type { DayRange, Table } from '../../../../core/analytics/types';
import { fmtNum } from '../../../shared/ui/charts';
import { monthsIn, factsFrom, splitFieldOf, type Answers } from './measureAsk';
import {
  breaks,
  changeLine,
  deltaRows,
  infoSentence,
  pointsOf,
  rowsSnapshot,
  signed,
  sinceFirst,
  snapshot,
  unitMark,
  type DeltaRow,
  type Facts,
  type Point,
} from './measureView';

const MONTH_NAMES = [
  'Ιανουάριος',
  'Φεβρουάριος',
  'Μάρτιος',
  'Απρίλιος',
  'Μάιος',
  'Ιούνιος',
  'Ιούλιος',
  'Αύγουστος',
  'Σεπτέμβριος',
  'Οκτώβριος',
  'Νοέμβριος',
  'Δεκέμβριος',
];
/** «Δεκέμβριος» for a range inside one month, else «01/10–15/12». */
export function rangeName(r: DayRange): string {
  if (monthsIn(r) === 1) return MONTH_NAMES[+r.from.slice(5, 7) - 1];
  return r.from.slice(8, 10) + '/' + r.from.slice(5, 7) + '–' + r.to.slice(8, 10) + '/' + r.to.slice(5, 7);
}
/** The words of the compare line: «Νοέμβριος, ίδιες μέρες». */
export const compareName = (before: DayRange): string => rangeName(before) + ', ίδιες μέρες';

/** One bar of «Ανά …». `pct` is the length, 0–100; `low` = on the wrong side of the limit. */
export interface SplitBar {
  key: string;
  label: string;
  value: string;
  pct: number;
  low: boolean;
}
/** «Γιατί άλλαξε» (a reason field) or «Πού άλλαξε» (the first split). */
export interface WhyData {
  title: string;
  sub: string;
  rows: DeltaRow[];
  total: number;
}
/** What the page draws. */
export interface PageData {
  facts: Facts & { ready: boolean };
  unit: '%' | '';
  /** The compare line on the days of the line (same length, null where the days before have no number). */
  compare: (number | null)[] | null;
  /** The change from the first day, for the signed columns (per 'day' only). */
  since: Point[];
  info: string;
  change: ReturnType<typeof changeLine>;
  why: WhyData | null;
  split: { title: string; bars: SplitBar[]; sub: string } | null;
  /** Columns per month for a period measure of two or more months. */
  months: Table | null;
}

const fieldLabel = (def: MeasureDef, key: string): string => fieldIn(SOURCES[def.base.source], key)?.label ?? key;

function whyOf(def: MeasureDef, range: DayRange, a: Answers): WhyData | null {
  const key = def.why ?? def.splits?.[0];
  if (!key || def.partOf || !a.why) return null;
  const rows =
    def.per === 'day'
      ? deltaRows(snapshot(a.why, 0), snapshot(a.why, a.why.rows.length - 1))
      : a.whyCmp
        ? deltaRows(rowsSnapshot(a.whyCmp), rowsSnapshot(a.why))
        : [];
  const from = range.from.slice(8, 10) + '/' + range.from.slice(5, 7);
  const to = range.to.slice(8, 10) + '/' + range.to.slice(5, 7);
  return {
    title: def.why ? 'Γιατί άλλαξε' : 'Πού άλλαξε',
    sub:
      (def.per === 'day' ? 'Από ' + from + ' ως ' + to : 'Σε σχέση με τις ίδιες μέρες πριν') +
      ', ανά ' +
      fieldLabel(def, key).toLowerCase() +
      ':',
    rows,
    total: Math.round(rows.reduce((s, r) => s + r.d, 0) * 10) / 10,
  };
}

function splitOf(def: MeasureDef, range: DayRange, a: Answers, all: boolean, limit: MeasureDef['limit']) {
  const key = splitFieldOf(def, all);
  if (!key || !a.split) return null;
  const read = (t: Table | null | undefined) => (def.per === 'day' ? snapshot(t ?? null, 0) : rowsSnapshot(t ?? null));
  const main = read(a.split);
  const part = def.partOf ? read(a.splitPart) : null;
  const rows = [...main].map(([k, x]) => {
    const base = part?.get(k)?.v;
    return { key: k, label: x.label, v: part ? (base ? Math.round((x.v / base) * 1000) / 10 : null) : x.v };
  });
  const shown = rows.flatMap((r) => (r.v == null ? [] : [{ ...r, v: r.v }]));
  if (shown.length === 0) return null;
  const top = Math.max(...shown.map((r) => r.v), 1);
  const percent = !!def.partOf;
  const day = def.per === 'day' ? range.to.slice(8, 10) + '/' + range.to.slice(5, 7) : 'διάστημα';
  return {
    title: 'Ανά ' + fieldLabel(def, key).toLowerCase() + ', ' + day,
    sub: percent
      ? 'κλίμακα 0–100%' + (limit ? ' · πορτοκαλί = κάτω από το όριο ' + fmtNum(limit.value) + '%' : '')
      : 'κλίμακα από 0',
    bars: shown.map(
      (r): SplitBar => ({
        key: r.key,
        label: r.label,
        value: fmtNum(r.v) + (percent ? '%' : ''),
        pct: percent ? Math.min(100, r.v) : Math.round((r.v / top) * 100),
        low: percent && breaks(r.v, limit),
      }),
    ),
  };
}

/** Everything the page draws for `def` over `range` (`asNumbers` = the numbers instead of the «%» view). */
export function pageData(
  def: MeasureDef,
  range: DayRange,
  a: Answers,
  opts: { all: boolean; compare: boolean },
): PageData {
  const facts = factsFrom(def, range, a);
  const unit = unitMark(def);
  const cmpPoints =
    opts.compare && a.cmp && def.per === 'day'
      ? pointsOf(a.cmp, def.partOf ? (a.cmpPart ?? undefined) : undefined)
      : null;
  return {
    facts,
    unit,
    compare: cmpPoints ? facts.points.map((_, i) => cmpPoints[i]?.v ?? null) : null,
    since: def.per === 'day' ? sinceFirst(facts.points) : [],
    info: facts.ready ? infoSentence(facts, def.limit) : '',
    change: facts.ready ? changeLine(facts) : null,
    why: whyOf(def, range, a),
    split: splitOf(def, range, a, opts.all, def.limit),
    months: def.per === 'period' && monthsIn(range) >= 2 ? (a.months ?? null) : null,
  };
}
/** The signed total of a change: «+8» (re-export for the card). */
export { signed };
