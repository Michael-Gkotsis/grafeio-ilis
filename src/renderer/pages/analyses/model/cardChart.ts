// The numbers of the small chart of a card: a line over the days, columns per month, or the top bars by a split.
//
// Purpose: pure `cardChart(def, facts, answers, limit)` gives the drawing as plain data (points, ticks, bars) in a
//   fixed 260 × 120 box, so the SVG component only draws it and a test can pin the scale.
// Does NOT: draw (ui/CardChart.tsx) or ask (useMeasureData.ts).
// Owner layer: renderer/pages/analyses. Why: the small chart and the big one use the SAME y scale (`domainOf`, from 0, a
//   percent 0–100); the limit is a dashed line on the same scale; an answer with no rows is `none`, never a flat line of 0.
// Covering test: test/analyses-home.test.ts.
import type { MeasureDef } from '../../../../core/analytics/defs';
import { fmtNum, linearMap } from '../../../shared/ui/charts';
import type { Answers } from './measureAsk';
import { domainOf, lastLabel, unitMark, type Facts, type Point } from './measureView';

/** The box of the drawing and its plot area. */
export const BOX = { w: 260, h: 120, left: 40, right: 6, top: 8, bottom: 22 } as const;
/** One tick of the y axis. */
export interface Tick {
  text: string;
  y: number;
}
/** The drawing of a small chart. */
export type CardDraw =
  | { kind: 'none'; note: string }
  | { kind: 'one'; text: string }
  | {
      kind: 'line';
      points: string;
      end: { x: number; y: number };
      ticks: Tick[];
      limitY: number | null;
      from: string;
      last: string;
    }
  | {
      kind: 'cols';
      cols: { key: string; label: string; value: string; x: number; y: number; h: number }[];
      ticks: Tick[];
      w: number;
    }
  | { kind: 'bars'; rows: { key: string; label: string; value: string; pct: number; low: boolean }[] };

const MONTHS = ['Ιαν', 'Φεβ', 'Μαρ', 'Απρ', 'Μάι', 'Ιουν', 'Ιουλ', 'Αυγ', 'Σεπ', 'Οκτ', 'Νοε', 'Δεκ'];
const r1 = (v: number): number => Math.round(v * 10) / 10;
const plot = { x0: BOX.left, x1: BOX.w - BOX.right, y0: BOX.h - BOX.bottom, y1: BOX.top };

function lineOf(points: Point[], unit: '%' | '', limit: number | undefined): CardDraw {
  const dom = domainOf(
    points.map((p) => p.v),
    unit,
    limit,
  );
  const y = linearMap(0, dom.max, plot.y0, plot.y1);
  const x = linearMap(0, points.length - 1, plot.x0 + 4, plot.x1 - 4);
  const at = points.map((p, i) => ({ x: r1(x(i)), y: r1(y(p.v)) }));
  return {
    kind: 'line',
    points: at.map((p) => p.x + ',' + p.y).join(' '),
    end: at[at.length - 1],
    ticks: dom.ticks.map((t) => ({ text: fmtNum(t) + (t === dom.max ? unit : ''), y: r1(y(t)) })),
    limitY: limit == null ? null : r1(y(limit)),
    from: points[0].label,
    last: lastLabel(points[points.length - 1], unit),
  };
}

/** The drawing of the small chart of a card; `limit` is the value of the limit of the tile, if any. */
export function cardChart(def: MeasureDef, f: Facts, a: Answers, limit?: number): CardDraw {
  const unit = unitMark(def);
  if (def.per === 'day') {
    if (f.points.length === 0) return { kind: 'none', note: 'Χωρίς στοιχεία' };
    if (f.points.length === 1) return { kind: 'one', text: lastLabel(f.points[0], unit) };
    return lineOf(f.points, unit, limit);
  }
  if (a.months && a.months.rows.length >= 2) {
    const values = a.months.rowTotals;
    const dom = domainOf(values, '');
    const y = linearMap(0, dom.max, plot.y0, plot.y1);
    const slot = (plot.x1 - plot.x0) / values.length;
    return {
      kind: 'cols',
      w: Math.min(30, slot - 8),
      ticks: dom.ticks.map((t) => ({ text: fmtNum(t), y: r1(y(t)) })),
      cols: a.months.rows.map((r, i) => ({
        key: r.key,
        label: MONTHS[+r.key.slice(5, 7) - 1] ?? r.label,
        value: fmtNum(values[i]),
        x: r1(plot.x0 + slot * i + slot / 2),
        y: r1(y(values[i])),
        h: r1(plot.y0 - y(values[i])),
      })),
    };
  }
  const s = a.split;
  if (s && s.rows.length > 0) {
    const order = s.rows
      .map((_, i) => i)
      .sort((p, q) => s.rowTotals[q] - s.rowTotals[p])
      .slice(0, 4);
    const top = Math.max(...order.map((i) => s.rowTotals[i]), 0);
    return {
      kind: 'bars',
      rows: order.map((i) => ({
        key: s.rows[i].key,
        label: s.rows[i].label,
        value: fmtNum(s.rowTotals[i]),
        pct: top > 0 ? Math.max(2, Math.round((s.rowTotals[i] / top) * 100)) : 0,
        low: false,
      })),
    };
  }
  return { kind: 'none', note: 'Χωρίς γράφημα' };
}
