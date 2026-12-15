// What a screen does with a measure: find it, make its questions, compare days, say the change, judge the limit.
//
// Purpose: `measureById`, `measureQuery`, `sameDaysBefore`, `changeWords`, `limitState` (all pure).
// Does NOT: run a query (query.ts), keep the list of definitions (commands/handlers/anaDefs.ts) or draw.
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: the tile, the page of a measure and the list of people behind it must ask the same question and say the same
//   words, so the rule is in one place.
// Covering test: test/analytics-defs.test.ts.
import { addDays, type ISODate } from '../lib/dates';
import type { AnaDef, BaseQuery, MeasureDef } from './defs';
import { MEASURES } from './measureCat';
import type { DayRange, Dim, Query } from './types';

/** The measure with `id`: from the catalogue ('cat:…') or from the own list `own`; undefined when there is none. */
export function measureById(id: string, own: readonly AnaDef[]): MeasureDef | undefined {
  const m = MEASURES.find((x) => x.id === id);
  if (m) return m;
  return own.find((d): d is MeasureDef => d.kind === 'measure' && d.id === id);
}

/**
 * The questions of measure `def` for `range`. Per 'day': the first group is the day (one value for each day) and a
 * split is the second group; per 'period': the split is the only group. `part` is the question of `partOf`, with the
 * same groups, so the screen divides cell by cell (the unit is then '%').
 */
export function measureQuery(def: MeasureDef, range: DayRange, split?: Dim): { main: Query; part?: Query } {
  const by: Dim[] = [...(def.per === 'day' ? [{ field: 'day', by: 'day' as const }] : []), ...(split ? [split] : [])];
  const make = (b: BaseQuery): Query => ({ ...b, range, ...(by.length ? { by } : {}) });
  return { main: make(def.base), ...(def.partOf ? { part: make(def.partOf) } : {}) };
}

const pad = (n: number): string => String(n).padStart(2, '0');
/**
 * The same days one month earlier, the end clamped to the length of that month: 01–15/12 gives 01–15/11, 31/03 gives
 * 28 or 29/02, January gives December of the year before. A range of more than one month keeps its first day clamped
 * the same way.
 */
export function sameDaysBefore(range: DayRange): DayRange {
  const back = (d: ISODate): ISODate => {
    const y = +d.slice(0, 4);
    const m = +d.slice(5, 7);
    const [py, pm] = m === 1 ? [y - 1, 12] : [y, m - 1];
    const last = +addDays(pm === 12 ? py + 1 + '-01-01' : py + '-' + pad(pm + 1) + '-01', -1).slice(8, 10);
    return py + '-' + pad(pm) + '-' + pad(Math.min(+d.slice(8, 10), last));
  };
  return { from: back(range.from), to: back(range.to) };
}

/** A number in the Greek style: decimal comma, a dot between thousands, no trailing zeros (one decimal at most). */
function num(v: number): string {
  const [int, dec = ''] = Math.abs(v).toFixed(1).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const tail = dec.replace(/0+$/, '');
  return tail ? grouped + ',' + tail : grouped;
}
/**
 * The change of a number, in words: «▼ 8 από 01/12», «▲ 4 από 01/12», «χωρίς αλλαγή». The number is how far `to` is
 * from `from`; `fromDay` is the day `from` is of ('dd/mm') and `unit` goes after the number ('' or '%' for a percent,
 * a change of a percent is in percentage points: «▼ 4 μονάδες από 01/12», never «4%», which would read as a share of
 * the old value; any other unit after a space).
 */
export function changeWords(from: number, to: number, fromDay: string, unit: string): string {
  const diff = Math.round((to - from) * 10) / 10;
  if (diff === 0) return 'χωρίς αλλαγή';
  const u = unit === '%' ? (Math.abs(diff) === 1 ? ' μονάδα' : ' μονάδες') : unit ? ' ' + unit : '';
  return (diff > 0 ? '▲ ' : '▼ ') + num(diff) + u + ' από ' + fromDay;
}

/** Where a value is against the limit of its measure: no limit, inside it, or outside it ('min' = at least, 'max' = at most). */
export function limitState(v: number, limit?: MeasureDef['limit']): 'none' | 'inside' | 'outside' {
  if (!limit) return 'none';
  return (limit.side === 'min' ? v >= limit.value : v <= limit.value) ? 'inside' : 'outside';
}
