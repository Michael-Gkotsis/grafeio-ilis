// What «Δείκτες» and the page of one measure show: the days, the value, the change, the words, the scale.
//
// Purpose: pure functions: `spanOf` / `SPANS` (the period chips), `pointsOf` / `totalOf` (a `Table` as the numbers of a
//   measure, with «% of» a second table), `domainOf` (the ONE y scale of the small and the big chart), `changeOf`,
//   `tone`, `unitWord`, `contextLine`, `infoSentence`, `limitChoices`, `lastLabel`, `deltaRows` (why / where it changed).
// Does NOT: ask the worker (useMeasureData.ts), draw (ui/) or write the list of followed measures (core/analytics/follow.ts).
// Owner layer: renderer/pages/analyses. Why: every number and word of the two pages is testable without a render, and the
//   honesty rules are in one place: the small and the big chart share `domainOf`, a percent axis is 0–100, the last value
//   always comes with its day, and an empty answer is «Χωρίς στοιχεία», never a zero drawn as data.
// Covering test: test/analyses-home.test.ts.
import type { MeasureDef } from '../../../../core/analytics/defs';
import { changeWords } from '../../../../core/analytics/measureUse';
import type { QSpan } from '../../../../core/analytics/questions';
import type { DayRange, Table } from '../../../../core/analytics/types';
import { fmtNum, lineDomain } from '../../../shared/ui/charts';

/** The period chips in order. */
export const SPANS: [QSpan, string][] = [
  ['today', 'Σήμερα'],
  ['week', '7 μέρες'],
  ['month', 'Αυτός ο μήνας'],
  ['quarter', '3 μήνες'],
  ['year', 'Φέτος'],
];
/** The period of a route param value; missing or unknown = «Αυτός ο μήνας». */
export function spanOf(param: string | undefined): QSpan {
  return SPANS.some(([id]) => id === param) ? (param as QSpan) : 'month';
}
/** The word of a period. */
export const spanWord = (span: QSpan): string => SPANS.find(([id]) => id === span)?.[1] ?? '';

/** One number of one day. `label` is «15/12». */
export interface Point {
  key: string;
  label: string;
  v: number;
}
const r1 = (v: number): number => Math.round(v * 10) / 10;
/** «2026-12-15» → «15/12»; any other key is returned as it is. */
export const dayLabel = (key: string): string =>
  /^\d{4}-\d{2}-\d{2}$/.test(key) ? key.slice(8, 10) + '/' + key.slice(5, 7) : key;
/** «2026-12-15» → «15/12/2026». */
export const dayFull = (key: string): string => key.slice(8, 10) + '/' + key.slice(5, 7) + '/' + key.slice(0, 4);

/**
 * The days of a measure from its table (one row for each day with data, in the order of time). With `part` the value is
 * main ÷ part × 100 and a day with no part, or a part of 0, is left out (not drawn as 0).
 */
export function pointsOf(main: Table, part?: Table): Point[] {
  const base = new Map((part?.rows ?? []).map((r, i) => [r.key, part?.rowTotals[i] ?? 0]));
  return main.rows.flatMap((r, i): Point[] => {
    const v = main.rowTotals[i];
    if (!part) return [{ key: r.key, label: dayLabel(r.key), v: r1(v) }];
    const b = base.get(r.key) ?? 0;
    return b > 0 ? [{ key: r.key, label: dayLabel(r.key), v: r1((v / b) * 100) }] : [];
  });
}
/** The one total of a measure over its days (with `part`: a percent); null when there is nothing to show. */
export function totalOf(main: Table | null, part?: Table | null): number | null {
  // a total of 0 is an answer (no weapon out); only a missing table, or a «%» of nothing, is «Χωρίς στοιχεία»
  if (!main) return null;
  if (!part) return r1(main.total);
  return part.total > 0 ? r1((main.total / part.total) * 100) : null;
}

/** The ONE y domain of every line (small card and big chart): 0 up, a percent 0–100, the limit counts too. */
export function domainOf(values: number[], unit: '%' | '', limit?: number): { max: number; ticks: number[] } {
  const d = lineDomain(limit == null ? values : [...values, limit], unit);
  return { max: d.max, ticks: d.ticks };
}

/** The change of a measure: the words and the sign of the move (`diff` is 0 for no change). */
export interface Change {
  words: string;
  diff: number;
}
/** «▼ 8 από 01/12» from `from` to `to` (a percent says «μονάδες»); `fromDay` is written after «από». */
export function changeOf(from: number, to: number, fromDay: string, unit: '%' | ''): Change {
  return { words: changeWords(from, to, fromDay, unit), diff: Math.round((to - from) * 10) / 10 };
}
/** Better = 'ok', worse = 'bad', no change or a measure with no good side = 'mid'. */
export function tone(good: MeasureDef['good'], diff: number): 'ok' | 'bad' | 'mid' {
  if (diff === 0 || good === 'mid') return 'mid';
  return (good === 'up') === diff > 0 ? 'ok' : 'bad';
}

const SOURCE_WORD: Record<string, string> = {
  hkai: 'άτομα',
  people: 'άτομα',
  duties: 'υπηρεσίες',
  status: 'καταστάσεις',
  requests: 'αιτήσεις',
  exits: 'έξοδοι',
  weaponMoves: 'όπλα',
  assets: 'τεμάχια',
  cadre: 'στελέχη',
  cadreAbs: 'απουσίες',
  cadreDuties: 'υπηρεσίες',
  papers: 'χαρτιά',
};
/** The thing a measure counts, in Greek («άτομα», «μέρες», «χιλιόμετρα»); a sum of days or km is named by the field. */
export function thingWord(def: MeasureDef): string {
  const m = def.base.measure;
  if (m.kind === 'sum' && m.field === 'days') return 'μέρες';
  if (m.kind === 'sum' && m.field === 'km') return 'χιλιόμετρα';
  // Distinct `$who` counts people, not records: «2 στελέχη», never «2 απουσίες».
  if (m.kind === 'distinct' && m.field === '$who') return def.base.source.startsWith('cadre') ? 'στελέχη' : 'άτομα';
  if (
    def.base.source === 'duties' &&
    def.base.filters?.some((f) => f.field === 'filled' && f.op === 'is' && f.value === false)
  )
    return 'θέσεις';
  return SOURCE_WORD[def.base.source] ?? 'τιμές';
}
/** The unit at the right of a card: «% της δύναμης», «άτομα», «υπηρεσίες, σύνολο διαστήματος». */
export function unitWord(def: MeasureDef): string {
  if (def.partOf) return '% της δύναμης';
  return def.per === 'period' ? thingWord(def) + ', σύνολο διαστήματος' : thingWord(def);
}
/** '%' for a measure that is a share of another, else ''. */
export const unitMark = (def: MeasureDef): '%' | '' => (def.partOf ? '%' : '');

/** The limit as text: «85%» or «12». */
export const limitText = (v: number, unit: '%' | ''): string => fmtNum(v) + unit;
/** Which side a new limit has: a measure that should go up gets a minimum, any other a maximum. */
export const limitSide = (good: MeasureDef['good']): 'min' | 'max' =>
  good === 'down' ? 'max' : good === 'up' ? 'min' : 'max';

/**
 * The values offered by the «Όριο» select: five round numbers around the current value (a step of 5 for a percent, else
 * about a tenth of the value, at least 1), never below 0 and never above 100 for a percent; the stored limit is always in.
 */
export function limitChoices(value: number | null, unit: '%' | '', stored?: number): number[] {
  const base = value ?? (unit === '%' ? 80 : 5);
  const step = unit === '%' ? 5 : Math.max(1, Math.round(Math.abs(base) / 10));
  const mid = Math.round(base / step) * step;
  const near = [-2, -1, 0, 1, 2].map((k) => mid + k * step).filter((v) => v >= 0 && (unit !== '%' || v <= 100));
  return [...new Set([...near, ...(stored == null ? [] : [stored])])].sort((a, b) => a - b);
}

/** The last value with its DAY («15/12: 87%»): a value is never shown without the day it belongs to. */
export const lastLabel = (p: Point, unit: '%' | ''): string => p.label + ': ' + fmtNum(p.v) + unit;
const days = (a: string, b: string): number => Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1;

/** The facts of a card or of the page. */
export interface Facts {
  def: MeasureDef;
  /** The days (per 'day') or empty. */
  points: Point[];
  /** The number: the last day (per 'day') or the total (per 'period'); null = «Χωρίς στοιχεία». */
  value: number | null;
  /** The number the change is measured from, and the words after «από». */
  from: number | null;
  fromDay: string;
}
/** The facts of a measure from its tables; `cmp` is the total of the same days one month earlier (per 'period'). */
export function factsOf(
  def: MeasureDef,
  main: Table | null,
  part: Table | null,
  cmp: number | null,
  cmpDay: string,
): Facts {
  if (def.per === 'day') {
    const points = main ? pointsOf(main, part ?? undefined) : [];
    const last = points[points.length - 1];
    return { def, points, value: last ? last.v : null, from: points[0]?.v ?? null, fromDay: points[0]?.label ?? '' };
  }
  return { def, points: [], value: totalOf(main, part), from: cmp, fromDay: cmpDay };
}
/** The change line of a card or null (no value, or nothing to compare). */
export function changeLine(f: Facts): (Change & { tone: 'ok' | 'bad' | 'mid' }) | null {
  if (f.value == null || f.from == null) return null;
  if (f.def.per === 'day' && f.points.length < 2) return null;
  const c = changeOf(f.from, f.value, f.fromDay, unitMark(f.def));
  return { ...c, tone: tone(f.def.good, c.diff) };
}
/**
 * The line of context under the big number: «154 από 178 άτομα · όριο σου 85%», or the limit alone, or where the days
 * started. `denominator` is the number the «% of» is made of (the last day's).
 */
export function contextLine(
  f: Facts,
  limit: MeasureDef['limit'] | undefined,
  mainValue: number | null,
  denominator: number | null,
): string {
  if (f.value == null) return 'Χωρίς στοιχεία';
  const parts: string[] = [];
  if (f.def.partOf && mainValue != null && denominator != null)
    parts.push(fmtNum(mainValue) + ' από ' + fmtNum(denominator) + ' ' + thingWord(f.def));
  else if (f.def.per === 'day' && f.points.length > 1)
    parts.push('Από ' + fmtNum(f.points[0].v) + unitMark(f.def) + ' στις ' + f.points[0].label);
  else if (f.from != null) parts.push('Πριν: ' + fmtNum(f.from) + unitMark(f.def) + ' (' + f.fromDay + ')');
  if (limit) parts.push('όριο σου ' + limitText(limit.value, unitMark(f.def)));
  return parts.join(' · ');
}

/** The blue sentence of the page: where the days started and ended, how many days, and where the limit is. */
export function infoSentence(f: Facts, limit: MeasureDef['limit'] | undefined): string {
  const unit = unitMark(f.def);
  const word = f.def.partOf ? '' : ' ' + thingWord(f.def);
  const lim = limit ? ' ' + limitSentence(f.value, limit, unit) : '';
  if (f.value == null) return 'Χωρίς στοιχεία για αυτή την περίοδο.';
  if (f.def.per === 'period') {
    const was = f.from == null ? '' : ' Την ίδια περίοδο πριν: ' + fmtNum(f.from) + unit + '.';
    return 'Στο διάστημα: ' + fmtNum(f.value) + unit + word + '.' + was + lim;
  }
  const first = f.points[0];
  const last = f.points[f.points.length - 1];
  if (f.points.length < 2) return lastLabel(last, unit) + word + '.' + lim;
  const n = days(first.key, last.key);
  const move =
    first.v === last.v
      ? 'Έμειναν ' + fmtNum(last.v) + unit + word + ' για ' + n + ' μέρες.'
      : 'Από ' + fmtNum(first.v) + unit + ' σε ' + fmtNum(last.v) + unit + word + ' σε ' + n + ' μέρες.';
  return move + lim;
}
/** «Είναι πάνω από το όριο 85%.» / «κάτω από» / «ακριβώς στο». */
export function limitSentence(v: number | null, limit: NonNullable<MeasureDef['limit']>, unit: '%' | ''): string {
  const t = limitText(limit.value, unit);
  if (v == null) return 'Το όριο είναι ' + t + '.';
  if (v === limit.value) return 'Είναι ακριβώς στο όριο ' + t + '.';
  return 'Είναι ' + (v > limit.value ? 'πάνω' : 'κάτω') + ' από το όριο ' + t + '.';
}
/** True when `v` is on the wrong side of the limit (a bar below a minimum, or above a maximum). */
export const breaks = (v: number, limit: MeasureDef['limit'] | undefined): boolean =>
  !!limit && (limit.side === 'min' ? v < limit.value : v > limit.value);

/** One row of «Γιατί άλλαξε» / «Πού άλλαξε»: the change of one group between two days or two periods. */
export interface DeltaRow {
  key: string;
  label: string;
  d: number;
}
/** The groups of a table with their value at row `at` (`null` row = nothing): group key → {label, v}. */
export function snapshot(t: Table | null, at: number): Map<string, { label: string; v: number }> {
  if (!t || at < 0 || at >= t.rows.length) return new Map();
  return new Map(t.cols.map((c, j) => [c.key, { label: c.label, v: t.cells[at][j] }]));
}
/** The change of every group from `from` to `to`, biggest move first; a group that did not change is left out. */
export function deltaRows(
  from: Map<string, { label: string; v: number }>,
  to: Map<string, { label: string; v: number }>,
): DeltaRow[] {
  const keys = [...new Set([...from.keys(), ...to.keys()])];
  return keys
    .map((key) => ({
      key,
      label: to.get(key)?.label ?? from.get(key)?.label ?? key,
      d: r1((to.get(key)?.v ?? 0) - (from.get(key)?.v ?? 0)),
    }))
    .filter((r) => r.d !== 0)
    .sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
}
/** The groups of a table as one column of the totals of each group (a table with one group by rows): key → {label, v}. */
export function rowsSnapshot(t: Table | null): Map<string, { label: string; v: number }> {
  return new Map((t?.rows ?? []).map((r, i) => [r.key, { label: r.label, v: t?.rowTotals[i] ?? 0 }]));
}
/** The signed number of a change: «+5», «−2». */
export const signed = (d: number): string => (d > 0 ? '+' : '') + fmtNum(d);

/** The «Από την 1η του μήνα» bars: the change of each day from the first day. */
export function sinceFirst(points: Point[]): Point[] {
  const first = points[0];
  return first ? points.map((p) => ({ ...p, v: r1(p.v - first.v) })) : [];
}
/** The range of the days before: re-exported for the compare line. */
export type { DayRange };
