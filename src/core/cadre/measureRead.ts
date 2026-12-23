// Readers of «Ευεργετικά Μέτρα»: the own measures of the settings and the measures of a member.
//
// Purpose: `readMeasures` (`Settings.measures`), `readMemberMeasures` (`CadreDutyPerson.measures`), `cleanStops`.
// Does NOT: decide who may do a duty (measures.ts) or write anything.
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: PA.4 (Michael 15/12): the data is saved in a file users upgrade in place, so a reader never throws and drops junk
//   (a wrong day, an unknown part, a double id) instead of failing. Results are cached per saved array.
// Covering test: test/pa4-measures-core.test.ts.
import type { ISODate } from '../lib/dates';
import type { Measure, MeasureLength, MeasureStops, MemberMeasure } from '../model/measures';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
/** The longest name of a measure. */
export const MEASURE_NAME_MAX = 60;
/** The longest reason of a member's measure. */
export const MEASURE_WHY_MAX = 120;
/** The most months a measure may last. */
export const MEASURE_MONTHS_MAX = 60;
/** Days of warning of an own measure when it has none. */
export const MEASURE_WARN = 14;
/** The most days of warning. */
export const MEASURE_WARN_MAX = 365;

/** A well-formed ISO day that exists in the calendar. */
export const okDay = (v: unknown): v is ISODate => {
  if (typeof v !== 'string' || !ISO.test(v)) return false;
  const d = new Date(v + 'T12:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

/** The parts of «what it stops» that are valid; null when none is left. */
export function cleanStops(raw: unknown): MeasureStops | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const dows = Array.isArray(r.dows)
    ? [...new Set(r.dows.filter((x): x is number => Number.isInteger(x) && x >= 0 && x <= 6))].sort()
    : [];
  const except = Array.isArray(r.except)
    ? [...new Set(r.except.filter((x): x is string => typeof x === 'string' && x !== ''))]
    : [];
  const out: MeasureStops = {
    ...(r.all === true ? { all: true as const } : {}),
    ...(except.length ? { except } : {}),
    ...(r.h24 === true ? { h24: true as const } : {}),
    ...(typeof r.endsAfter === 'string' && HHMM.test(r.endsAfter) ? { endsAfter: r.endsAfter } : {}),
    ...(dows.length ? { dows } : {}),
    ...(r.holidays === true ? { holidays: true as const } : {}),
    ...(r.night === true ? { night: true as const } : {}),
    ...(typeof r.nightMax === 'number' && Number.isInteger(r.nightMax) && r.nightMax >= 1 && r.nightMax <= 31
      ? { nightMax: r.nightMax }
      : {}),
    ...(r.pairNight === true ? { pairNight: true as const } : {}),
  };
  return Object.keys(out).length ? out : null;
}

function cleanLength(raw: unknown): MeasureLength {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  if (r.t === 'until') return { t: 'until' };
  if (r.t === 'months' && typeof r.n === 'number' && Number.isInteger(r.n) && r.n >= 1 && r.n <= MEASURE_MONTHS_MAX)
    return { t: 'months', n: r.n };
  return { t: 'none' };
}

const NO_MEASURES: Measure[] = [];
const measuresIdx = new WeakMap<object, Measure[]>();

/**
 * The own measures of `Settings.measures`: an entry with no id, no name or nothing it stops is dropped, a second entry
 * with the same id too. Never throws. Cached per saved array.
 * @param raw - the saved value (any shape)
 */
export function readMeasures(raw: unknown): Measure[] {
  if (!Array.isArray(raw) || !raw.length) return NO_MEASURES;
  const hit = measuresIdx.get(raw);
  if (hit) return hit;
  const seen = new Set<string>();
  const out: Measure[] = [];
  for (const x of raw) {
    const r = x && typeof x === 'object' ? (x as Record<string, unknown>) : {};
    const id = typeof r.id === 'string' ? r.id.trim() : '';
    const name = typeof r.name === 'string' ? r.name.trim().slice(0, MEASURE_NAME_MAX) : '';
    const stops = cleanStops(r.stops);
    if (!id || !name || !stops || seen.has(id)) continue;
    seen.add(id);
    const warn =
      typeof r.warn === 'number' && Number.isFinite(r.warn)
        ? Math.min(MEASURE_WARN_MAX, Math.max(0, Math.round(r.warn)))
        : undefined;
    out.push({
      id,
      name,
      stops,
      length: cleanLength(r.length),
      ...(warn !== undefined ? { warn } : {}),
      ...(r.ask === true ? { ask: true as const } : {}),
      ...(r.hidden === true ? { hidden: true as const } : {}),
    });
  }
  measuresIdx.set(raw, out);
  return out;
}

const NO_MINE: MemberMeasure[] = [];
const mineIdx = new WeakMap<object, MemberMeasure[]>();

/**
 * The measures of one member: an entry with no id, a wrong `from`, or a `to` before `from` is dropped (a wrong `to` alone
 * only loses the `to`), and a second entry of the same measure too. Never throws. Cached per saved array.
 * @param raw - the saved value (any shape)
 */
export function readMemberMeasures(raw: unknown): MemberMeasure[] {
  if (!Array.isArray(raw) || !raw.length) return NO_MINE;
  const hit = mineIdx.get(raw);
  if (hit) return hit;
  const seen = new Set<string>();
  const out: MemberMeasure[] = [];
  for (const x of raw) {
    const r = x && typeof x === 'object' ? (x as Record<string, unknown>) : {};
    const mid = typeof r.mid === 'string' ? r.mid.trim() : '';
    if (!mid || seen.has(mid) || !okDay(r.from)) continue;
    const to = okDay(r.to) ? r.to : undefined;
    if (to && to < r.from) continue;
    const why = typeof r.why === 'string' ? r.why.trim().slice(0, MEASURE_WHY_MAX) : '';
    seen.add(mid);
    const partner = typeof r.with === 'string' ? r.with.trim() : '';
    out.push({
      mid,
      from: r.from,
      ...(to ? { to } : {}),
      ...(why ? { why } : {}),
      ...(partner ? { with: partner } : {}),
    });
  }
  mineIdx.set(raw, out);
  return out;
}
