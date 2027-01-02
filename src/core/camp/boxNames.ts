// Where the name of a building or of an area stands on the sketch of the camp, whole.
//
// Purpose: `boxNames`: each name inside its box (one line, then two lines at a space), else outside, right below the
//   box (above when there is no place below) in the normal letter size. A name is never cut.
// Does NOT: measure texts (the caller gives `width` and `line`) or draw.
// Owner layer: core/camp (pure). Units are the caller's (screen px, paper pt).
// Why: the screen and the paper follow one rule, and `placeLabels` (labels.ts) must know where an outside name stands.
// Covering test: test/camp-box-names.test.ts.
import type { Box } from './labels';

export interface NamedBox {
  id: string;
  text: string;
  box: Box;
}

export interface NameRule {
  /** Letter sizes, the largest first; the first is the normal size. */
  sizes: readonly number[];
  width: (text: string, size: number) => number;
  /** Height of one line. */
  line: (size: number) => number;
  /** Free space kept at the two ends of a name inside its box. */
  pad: number;
  /** The same for a turned name in a tall box. */
  padTurned: number;
}

export interface NameAt {
  lines: string[];
  size: number;
  /** The name runs upwards. */
  turned: boolean;
  outside: boolean;
  /** Centre of the block of lines. */
  x: number;
  y: number;
  /** The place the block takes, as seen (a turned block is tall). */
  w: number;
  h: number;
}

/** From a box to the name outside it. */
const GAP = 2;
/** Free space at the two ends of an outside name, so two names do not read as one. */
const APART = 6;

const widest = (lines: readonly string[], size: number, rule: NameRule): number =>
  Math.max(...lines.map((l) => rule.width(l, size)));

// The text in two lines, split at the space that makes the longer line shortest; null = no space.
function halves(text: string, size: number, rule: NameRule): string[] | null {
  const words = text.split(/\s+/).filter(Boolean);
  const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  return splits.sort((a, b) => widest(a, size, rule) - widest(b, size, rule))[0] ?? null;
}

function inside(text: string, box: Box, rule: NameRule): NameAt | null {
  const turned = box.h > box.w * 1.4;
  const along = turned ? box.h - rule.padTurned : box.w - rule.pad;
  const across = turned ? box.w : box.h;
  for (const count of [1, 2])
    for (const size of rule.sizes) {
      const lines = count === 1 ? [text] : halves(text, size, rule);
      if (!lines) continue;
      const length = widest(lines, size, rule);
      const height = lines.length * rule.line(size);
      if (length > along || height > across) continue;
      const [w, h] = turned ? [height, length] : [length, height];
      return { lines, size, turned, outside: false, x: box.x + box.w / 2, y: box.y + box.h / 2, w, h };
    }
  return null;
}

// How much of a block of `w` x `h` centred at `x`, `y` covers the boxes.
const covered = (x: number, y: number, w: number, h: number, boxes: readonly Box[]): number =>
  boxes.reduce((n, b) => {
    const ow = Math.min(x + w / 2, b.x + b.w) - Math.max(x - w / 2, b.x);
    const oh = Math.min(y + h / 2, b.y + b.h) - Math.max(y - h / 2, b.y);
    return ow > 0 && oh > 0 ? n + ow * oh : n;
  }, 0);

interface Bounds {
  w: number;
  h: number;
}

function outside(text: string, box: Box, avoid: readonly Box[], bounds: Bounds, rule: NameRule): NameAt {
  const size = rule.sizes[0]!;
  const lines = rule.width(text, size) <= bounds.w ? [text] : (halves(text, size, rule) ?? [text]);
  const w = widest(lines, size, rule);
  const h = lines.length * rule.line(size);
  const x = Math.max(w / 2, Math.min(box.x + box.w / 2, bounds.w - w / 2));
  const below = box.y + box.h + GAP + h / 2;
  const above = box.y - GAP - h / 2;
  // what stands in the way: a side with no room on the sketch counts as worse than any cover
  const cost = (y: number) =>
    (y - h / 2 < 0 || y + h / 2 > bounds.h ? bounds.w * bounds.h : 0) + covered(x, y, w, h, avoid);
  const chosen = cost(above) < cost(below) ? above : below;
  const y = Math.max(h / 2, Math.min(chosen, bounds.h - h / 2));
  return { lines, size, turned: false, outside: true, x, y, w, h };
}

/**
 * The place of every name, by id. A name with no letters gets none.
 * @param avoid what an outside name should not cover besides the other boxes (marks of places)
 * @param bounds the size of the sketch; an outside name stays inside it
 * @see test/camp-box-names.test.ts
 */
export function boxNames(
  boxes: readonly NamedBox[],
  avoid: readonly Box[],
  bounds: Bounds,
  rule: NameRule,
): Record<string, NameAt> {
  const named = boxes
    .filter((b) => b.text.trim())
    .sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x || (a.id < b.id ? -1 : 1));
  const within = named.map((b) => inside(b.text.trim(), b.box, rule));
  const taken: Box[] = [...avoid];
  return Object.fromEntries(
    named.map((b, i) => {
      const fit = within[i];
      if (fit) return [b.id, fit];
      const others = boxes.filter((o) => o.id !== b.id).map((o) => o.box);
      const out = outside(b.text.trim(), b.box, [...taken, ...others], bounds, rule);
      taken.push({ x: out.x - out.w / 2 - APART, y: out.y - out.h / 2, w: out.w + 2 * APART, h: out.h });
      return [b.id, out];
    }),
  );
}
