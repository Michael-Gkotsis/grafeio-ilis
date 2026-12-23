// The geometry of a pie: the angles, the SVG path and the label place of each slice.
//
// Purpose: `pieSlices(parts, cx, cy, r)` gives for each part its share, its path (a wedge from the middle, or a whole circle for
//   a single part) and the place of its label outside the rim. `PIE_MAX` and `PIE_MIN` = the 2 to 5 parts a pie may have.
// Does NOT: draw, colour or place two labels apart (spreadLabels does that); a part with no value (0 or less) gets no slice.
// Owner layer: renderer/shared/ui/charts/model. Why: the rules of a pie (it starts at 12 o'clock and goes clockwise, the shares
//   add up to 100) must be testable without a render, and a path must never hold a NaN.
// Covering test: test/charts-kinds-render.test.ts.
import { round1 } from './scale';
import type { Slot } from './series';

/** The most parts of a pie. */
export const PIE_MAX = 5;
/** The fewest parts of a pie. */
export const PIE_MIN = 2;

/** A part of the total. */
export interface PiePart {
  key: string;
  label: string;
  value: number;
  /** The colour to keep; missing = by the place in the pie. */
  slot?: Slot;
  /** False: the slice has no press. */
  press?: boolean;
}
/** A slice: the part, its share (0 to 100), its path and where its label starts. */
export interface Slice extends PiePart {
  index: number;
  pct: number;
  path: string;
  /** The place of the label: the end of its anchor, outside the rim. */
  lx: number;
  ly: number;
  /** True when the label is at the right of the middle (`text-anchor: start`). */
  right: boolean;
}

const point = (cx: number, cy: number, r: number, a: number): [number, number] => [
  round1(cx + r * Math.cos(a)),
  round1(cy + r * Math.sin(a)),
];

/**
 * The slices of `parts` in their order, from 12 o'clock clockwise; parts with no value are left out.
 * @param pad - the distance of a label from the rim, px
 */
export function pieSlices(parts: PiePart[], cx: number, cy: number, r: number, pad = 12): Slice[] {
  const live = parts.filter((p) => p.value > 0);
  const total = live.reduce((a, p) => a + p.value, 0);
  if (!(total > 0)) return [];
  let at = -Math.PI / 2;
  return live.map((p, index) => {
    const turn = (p.value / total) * Math.PI * 2;
    const from = at;
    at += turn;
    const mid = from + turn / 2;
    const [x0, y0] = point(cx, cy, r, from);
    const [x1, y1] = point(cx, cy, r, from + turn);
    const [lx, ly] = point(cx, cy, r + pad, mid);
    // why: a wedge of the whole circle has the same start and end point, so the arc would draw nothing: two half arcs
    const path =
      live.length === 1
        ? `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`
        : `M${cx} ${cy}L${x0} ${y0}A${r} ${r} 0 ${turn > Math.PI ? 1 : 0} 1 ${x1} ${y1}z`;
    return { ...p, index, pct: (p.value / total) * 100, path, lx, ly, right: Math.cos(mid) >= 0 };
  });
}
