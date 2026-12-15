// The ΗΚΑΙ numbers of a range of days, in columns.
//
// Purpose: `FACTS_VERSION`, `DaySeries`, `daySeries`, `seriesRow`, `seriesCells`, `factsWindow`.
// Does NOT: read or write files (main/shared/facts does), and it never counts on its own: every number is one of
//   `hkaiCounts`, so a facts copy equals the app.
// Owner layer: core/facts (no fs, no Electron, no React).
// Why: the higher office shows the day numbers of every office below it. Opening each copy (~70-95 ms with sql.js, 15-20 s
//   for 30 offices on the target PC) is too slow, so the numbers of a window of days are made once per copy.
// Covering tests: test/levels-facts.test.ts, test/levels-perf.test.ts.
import type { ISODate } from '../lib/dates';
import { addDays, daysBetween } from '../lib/dates';
import { hkaiCounts } from '../duty/hkaiCount';
import type { AppState } from '../model/state';
import type { OfficeRow } from '../org';

/** The version of the facts format; a file with another number is ignored. */
export const FACTS_VERSION = 1;

/**
 * The numbers of `n` days from `from`: one array of length `n` for each number. `cells` key = `${row}|${col}` of every
 * ΗΚΑΙ rank cell that is not zero on some day of the range (own and hand columns too); other days hold 0.
 */
export interface DaySeries {
  v: number;
  from: ISODate;
  n: number;
  total: number[];
  apo: number[];
  kol: number[];
  avail: number[];
  guardsN: number[];
  cells: Record<string, number[]>;
}

/** The days `[from, to]` of a facts copy for `today`: a year back and two weeks ahead (planned leaves show ahead). */
export function factsWindow(today: ISODate): { from: ISODate; to: ISODate } {
  return { from: addDays(today, -366), to: addDays(today, 14) };
}

/** The series of `state` for the days `from` to `to`, both included (`n` = 0 when `to` is before `from`). One `hkaiCounts` per day. */
export function daySeries(state: AppState, from: ISODate, to: ISODate): DaySeries {
  const n = Math.max(0, daysBetween(from, to));
  const series: DaySeries = {
    v: FACTS_VERSION,
    from,
    n,
    total: new Array<number>(n).fill(0),
    apo: new Array<number>(n).fill(0),
    kol: new Array<number>(n).fill(0),
    avail: new Array<number>(n).fill(0),
    guardsN: new Array<number>(n).fill(0),
    cells: {},
  };
  // hot path: one hkaiCounts per day of a year, for each office below (bench:levels)
  for (let i = 0; i < n; i++) {
    const h = hkaiCounts(state, addDays(from, i));
    series.total[i] = h.total;
    series.apo[i] = h.apo;
    series.kol[i] = h.kol;
    series.avail[i] = h.avail;
    series.guardsN[i] = h.guardsN;
    for (const [row, r] of Object.entries(h.rank)) {
      for (const [col, v] of Object.entries(r.c)) {
        if (!v) continue;
        const key = `${row}|${col}`;
        const xs = series.cells[key] ?? new Array<number>(n).fill(0);
        xs[i] = v;
        series.cells[key] = xs;
      }
    }
  }
  return series;
}

const indexOf = (s: DaySeries, date: ISODate): number => {
  // `daysBetween` counts both ends, so the first day is 1
  const i = daysBetween(s.from, date) - 1;
  return i >= 0 && i < s.n ? i : -1;
};

/** The five numbers of `date`, or null when the day is outside the range. */
export function seriesRow(series: DaySeries, date: ISODate): OfficeRow | null {
  const i = indexOf(series, date);
  if (i < 0) return null;
  return {
    total: series.total[i],
    apo: series.apo[i],
    kol: series.kol[i],
    avail: series.avail[i],
    guardsN: series.guardsN[i],
  };
}

/** The non-zero ΗΚΑΙ rank cells of `date` (key `${row}|${col}`); empty outside the range. */
export function seriesCells(series: DaySeries, date: ISODate): Record<string, number> {
  const i = indexOf(series, date);
  const out: Record<string, number> = {};
  if (i < 0) return out;
  for (const [key, xs] of Object.entries(series.cells)) if (xs[i]) out[key] = xs[i];
  return out;
}
