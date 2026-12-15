// What a small tile shows: its days, its value, its colour, the lines under the number and the tiny line of 30 days.
//
// Purpose: pure functions: `tileRange` (the days a tile asks), `tileJobs` (its questions), `tileShown` (everything the
//   tile draws), `shownColour` (the five tints; «Με όριο» = ok inside the limit, bad outside, warn with no value),
//   `sinceWords` («▲ 2 από χθες», «ίδια με χθες»), `sparkOf` (the points of the tiny line).
// Does NOT: ask the worker (useMeasureData.ts), draw (ui/TileStrip.tsx) or write the row (core/analytics/tiles.ts).
// Owner layer: renderer/pages/analyses. Why: a tile shows the value of TODAY: a per-day measure asks its last 30 days in
//   ONE question (the last day = the value, the day before = the change, all of them = the tiny line); a period measure
//   asks the month so far and the same days one month earlier. The tiny line has the same 0-based scale rule as the cards.
// Covering test: test/analyses-tiles.test.ts.
import type { MeasureDef, TileColour, TileDef } from '../../../../core/analytics/defs';
import { limitState } from '../../../../core/analytics/measureUse';
import type { DayRange } from '../../../../core/analytics/types';
import { addDays } from '../../../../core/lib/dates';
import { upper } from '../../../../core/lib/text';
import { fmtNum, linearMap } from '../../../shared/ui/charts';
import { cardJobs, type Answers, type Job } from './measureAsk';
import { domainOf, limitText, pointsOf, totalOf, unitMark, type Point } from './measureView';

/** The days of a tile: a per-day measure its last 30 days; a period measure the month so far. */
export function tileRange(def: MeasureDef, today: string): DayRange {
  return def.per === 'day' ? { from: addDays(today, -29), to: today } : { from: today.slice(0, 8) + '01', to: today };
}
/** The questions of a tile (the number and its «%» part, and for a period the same days a month earlier). */
export function tileJobs(def: MeasureDef, today: string, all: boolean): Job[] {
  return cardJobs(def, tileRange(def, today), all).filter(
    (j) => !j.key.endsWith('|months') && !j.key.endsWith('|split'),
  );
}
/** The limit of a tile: its own, else the one of the measure. */
export const tileLimit = (tile: TileDef, def: MeasureDef): MeasureDef['limit'] => tile.limit ?? def.limit;

/** The tint a tile has: a fixed colour as it is; 'limit' = ok inside the limit, bad outside, warn with no value or no limit. */
export function shownColour(
  colour: TileColour,
  value: number | null,
  limit: MeasureDef['limit'],
): Exclude<TileColour, 'limit'> {
  if (colour !== 'limit') return colour;
  if (value == null || !limit) return 'warn';
  return limitState(value, limit) === 'inside' ? 'ok' : 'bad';
}

/** «▲ 2 από χθες», «▼ 3 μονάδες από χθες», or «ίδια με χθες»; `since` is «χθες» or «τον προηγούμενο μήνα». */
export function sinceWords(diff: number, unit: '%' | '', since: string): string {
  if (diff === 0) return 'ίδια με ' + since;
  const u = unit === '%' ? (Math.abs(diff) === 1 ? ' μονάδα' : ' μονάδες') : '';
  return (diff > 0 ? '▲ ' : '▼ ') + fmtNum(Math.abs(diff)) + u + ' από ' + since;
}

/** The tiny line: points in a `SPARK` box, the end dot and the limit line (null when the limit is off the scale). */
export interface Spark {
  points: string;
  end: { x: number; y: number };
  limitY: number | null;
}
/** The size of the tiny line. */
export const SPARK = { w: 120, h: 26, pad: 3 } as const;
const r1 = (v: number): number => Math.round(v * 10) / 10;
/** The tiny line of `points` on the scale of the cards (from 0, a percent 0–100, the limit counts too); null under two points. */
export function sparkOf(points: Point[], unit: '%' | '', limit?: number): Spark | null {
  if (points.length < 2) return null;
  const dom = domainOf(
    points.map((p) => p.v),
    unit,
    limit,
  );
  const y = linearMap(0, dom.max, SPARK.h - SPARK.pad, SPARK.pad);
  const x = linearMap(0, points.length - 1, SPARK.pad, SPARK.w - SPARK.pad);
  const at = points.map((p, i) => ({ x: r1(x(i)), y: r1(y(p.v)) }));
  return {
    points: at.map((p) => p.x + ',' + p.y).join(' '),
    end: at[at.length - 1],
    limitY: limit == null ? null : r1(y(limit)),
  };
}

/** What a tile draws. */
export interface TileShown {
  id: string;
  /** In CAPITALS. */
  title: string;
  /** False until the main answer is here: the tile shows «…». */
  ready: boolean;
  /** The number with its unit; null = «Χωρίς στοιχεία». */
  value: string | null;
  colour: Exclude<TileColour, 'limit'>;
  /** The words under the number, in the order change, limit. */
  under: string[];
  /** 'ok' / 'bad' / 'mid': the tone of the change line (by `good`). */
  tone: 'ok' | 'bad' | 'mid';
  spark: Spark | null;
}
const toneOf = (good: MeasureDef['good'], diff: number): 'ok' | 'bad' | 'mid' =>
  diff === 0 || good === 'mid' ? 'mid' : (good === 'up') === diff > 0 ? 'ok' : 'bad';

/** The days of a per-day measure: the number, the day before it (only when it is really yesterday) and all the points. */
function dayFacts(def: MeasureDef, a: Answers): { value: number | null; prev: number | null; points: Point[] } {
  const points = a.main ? pointsOf(a.main, def.partOf ? (a.part ?? undefined) : undefined) : [];
  const last = points[points.length - 1];
  const before = points[points.length - 2];
  const prev = last && before && before.key === addDays(last.key, -1) ? before.v : null;
  return { value: last ? last.v : null, prev, points };
}

/** Everything a tile draws, from its answers (`a`, found with `answersOf` for `tileRange`). */
export function tileShown(tile: TileDef, def: MeasureDef, a: Answers): TileShown {
  const unit = unitMark(def);
  const ready = a.main !== undefined && (!def.partOf || a.part !== undefined);
  const day = def.per === 'day';
  const f = day
    ? dayFacts(def, a)
    : {
        value: totalOf(a.main ?? null, def.partOf ? (a.part ?? null) : null),
        prev: def.partOf || !a.cmp ? null : totalOf(a.cmp),
        points: [] as Point[],
      };
  const limit = tileLimit(tile, def);
  const under: string[] = [];
  let diff = 0;
  if (ready && f.value != null) {
    if (tile.under.includes('change') && f.prev != null) {
      diff = r1(f.value - f.prev);
      under.push(sinceWords(diff, unit, day ? 'χθες' : 'τον προηγούμενο μήνα'));
    }
    if (tile.under.includes('limit') && limit) under.push('όριο ' + limitText(limit.value, unit));
  }
  return {
    id: tile.id,
    title: upper(tile.title?.trim() || def.name),
    ready,
    value: f.value == null ? null : fmtNum(f.value) + unit,
    colour: shownColour(tile.colour, f.value, limit),
    under,
    tone: toneOf(def.good, diff),
    spark:
      ready && f.value != null && tile.under.includes('spark') && day ? sparkOf(f.points, unit, limit?.value) : null,
  };
}
