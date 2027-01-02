// Where the label of each place goes on the sketch of the camp.
//
// Purpose: `placeLabels`: a box for each label that covers no other label and no mark and stays inside, and the line
//   that joins a mark to a label that does not touch it.
// Does NOT: measure texts (the caller gives the sizes) or draw.
// Owner layer: core/camp (pure). All numbers in the same unit (screen px).
// Why: 40 places on a small screen must stay readable; the result must not change with the order of the list.
// Covering test: test/camp-labels.test.ts.

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** `x`, `y` = the mark; `w`, `h` = the size of its label. */
export interface Mark extends Box {
  id: string;
}

export type Side = 'r' | 'l' | 'b' | 't' | 'tr' | 'br' | 'tl' | 'bl';

export interface LabelAt {
  x: number;
  y: number;
  side: Side;
  /** From the mark to the label; null when they touch. */
  line: [number, number, number, number] | null;
}

export interface LabelInput {
  marks: readonly Mark[];
  /** Boxes that a label should not cover when it has the choice (names of buildings). */
  keep: readonly Box[];
  /** Boxes that a label never covers (names that stand outside their buildings). */
  block?: readonly Box[];
  width: number;
  height: number;
}

/** Half the size of a mark: a label never covers this. */
export const MARK_R = 9;
// Near first: how far a label stands from its mark.
const GAPS = [3, 20, 40, 66];
const SIDES: readonly Side[] = ['r', 'l', 'b', 't', 'tr', 'br', 'tl', 'bl'];
// The step of the search for a free place when no place around the mark is free.
const STEP = 12;

// Top left corner of a label at `gap` from its mark, on one side.
function corner(m: Mark, side: Side, gap: number): [number, number] {
  const d = MARK_R + gap;
  const right = side === 'r' || side === 'tr' || side === 'br';
  const left = side === 'l' || side === 'tl' || side === 'bl';
  const x = right ? m.x + d : left ? m.x - d - m.w : m.x - m.w / 2;
  const top = side === 't' || side === 'tr' || side === 'tl';
  const bottom = side === 'b' || side === 'br' || side === 'bl';
  return [x, top ? m.y - d - m.h : bottom ? m.y + d : m.y - m.h / 2];
}

const clamp = (v: number, max: number) => Math.max(0, Math.min(v, max));

const over = (a: Box, b: Box): number => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
};

interface Spot extends Box {
  side: Side;
}

// why these sizes: a name that a label covers is lost, a label a little further from its mark is not. Covering any of a
// name costs more than the longest way round a mark (`GAPS` and half a label).
const NAME_COVERED = 120;
const NAME_AREA = 4;

// What a place costs: `hard` = covered labels and marks, `soft` = covered names and the distance from the mark.
function cost(spot: Spot, m: Mark, dots: readonly Box[], taken: readonly Box[], keep: readonly Box[]) {
  // why: a label on a label is worse than a label on a mark, because both texts are lost
  const hard = taken.reduce((n, b) => n + over(spot, b) * 2, 0) + dots.reduce((n, b) => n + over(spot, b), 0);
  const dx = Math.max(spot.x - m.x, 0, m.x - spot.x - spot.w);
  const dy = Math.max(spot.y - m.y, 0, m.y - spot.y - spot.h);
  const covered = keep.reduce((n, b) => n + over(spot, b), 0);
  const names = covered > 0 ? NAME_COVERED + covered / NAME_AREA : 0;
  const soft = names + Math.hypot(dx, dy) + SIDES.indexOf(spot.side) / 10;
  return { hard, soft };
}

const better = (a: { hard: number; soft: number }, b: { hard: number; soft: number }) =>
  a.hard < b.hard || (a.hard === b.hard && a.soft < b.soft);

// The best place of one label with the others where they are.
function best(m: Mark, input: LabelInput, dots: readonly Box[], taken: readonly Box[]) {
  const put = (x: number, y: number, side: Side): Spot => ({
    x: clamp(x, input.width - m.w),
    y: clamp(y, input.height - m.h),
    w: m.w,
    h: m.h,
    side,
  });
  const held = input.block ? [...input.block, ...taken] : taken;
  let spot: Spot | null = null;
  let score = { hard: Infinity, soft: Infinity };
  const look = (next: Spot) => {
    const c = cost(next, m, dots, held, input.keep);
    if (better(c, score)) {
      spot = next;
      score = c;
    }
  };
  for (const gap of GAPS) for (const side of SIDES) look(put(...corner(m, side, gap), side));
  if (score.hard > 0 || score.soft >= NAME_COVERED) {
    // why: a crowd of marks can block every place around one of them, or leave only the names of buildings, although the
    // sketch has room
    for (let y = 0; y <= input.height - m.h; y += STEP)
      for (let x = 0; x <= input.width - m.w; x += STEP) look(put(x, y, x + m.w / 2 < m.x ? 'l' : 'r'));
  }
  return { spot: spot!, hard: score.hard };
}

function lineOf(m: Mark, s: Spot): LabelAt['line'] {
  const x = Math.max(s.x, Math.min(m.x, s.x + s.w));
  const y = Math.max(s.y, Math.min(m.y, s.y + s.h));
  return Math.hypot(x - m.x, y - m.y) > MARK_R + GAPS[0]! + 2 ? [m.x, m.y, x, y] : null;
}

/** The place of every label, by mark id. */
export function placeLabels(input: LabelInput): Record<string, LabelAt> {
  const marks = [...input.marks].sort((a, b) => a.y - b.y || a.x - b.x || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const dots = marks.map((m) => ({ x: m.x - MARK_R, y: m.y - MARK_R, w: 2 * MARK_R, h: 2 * MARK_R }));
  const spots: Spot[] = [];
  const hard: number[] = [];
  for (const m of marks) {
    const found = best(m, input, dots, spots);
    spots.push(found.spot);
    hard.push(found.hard);
  }
  // one more pass for those that could not have a free place, the worst first, now that all the others stand
  const worst = marks
    .map((_, i) => i)
    .filter((i) => hard[i]! > 0)
    .sort((a, b) => hard[b]! - hard[a]! || a - b);
  for (const i of worst)
    spots[i] = best(
      marks[i]!,
      input,
      dots,
      spots.filter((_, j) => j !== i),
    ).spot;
  return Object.fromEntries(
    marks.map((m, i) => {
      const s = spots[i]!;
      return [m.id, { x: s.x, y: s.y, side: s.side, line: lineOf(m, s) }];
    }),
  );
}
