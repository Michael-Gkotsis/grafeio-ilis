// Where the labels of the places of the camp go (core/camp/labels.ts).
import { describe, expect, it } from 'vitest';
import { MARK_R, placeLabels, type Box, type Mark } from '../src/core/camp/labels';

// A small seeded random number, so a failing run can be repeated.
const random = (seed: number) => () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};

const cross = (a: Box, b: Box) =>
  a.x < b.x + b.w - 1e-6 && b.x < a.x + a.w - 1e-6 && a.y < b.y + b.h - 1e-6 && b.y < a.y + a.h - 1e-6;

const WIDTH = 900;
const HEIGHT = 600;

// Marks at least 60 px apart with labels up to 130 × 36: there is room for all of them.
function marksOf(seed: number): Mark[] {
  const next = random(seed);
  const out: Mark[] = [];
  const many = 2 + Math.floor(next() * 11);
  while (out.length < many) {
    const x = MARK_R + next() * (WIDTH - 2 * MARK_R);
    const y = MARK_R + next() * (HEIGHT - 2 * MARK_R);
    if (out.every((m) => Math.hypot(m.x - x, m.y - y) > 60))
      out.push({ id: 'm' + out.length, x, y, w: 40 + next() * 90, h: next() < 0.5 ? 22 : 36 });
  }
  return out;
}

describe('the labels of the places', () => {
  it('cross no label and no mark, stay inside and do not depend on the order of the list (200 inputs)', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const marks = marksOf(seed);
      const input = { marks, keep: [{ x: 300, y: 200, w: 200, h: 16 }], width: WIDTH, height: HEIGHT };
      const at = placeLabels(input);
      const boxes = marks.map((m) => ({ ...at[m.id]!, w: m.w, h: m.h }));
      const dots = marks.map((m) => ({ x: m.x - MARK_R, y: m.y - MARK_R, w: 2 * MARK_R, h: 2 * MARK_R }));
      for (const [i, b] of boxes.entries()) {
        expect(b.x >= 0 && b.y >= 0 && b.x + b.w <= WIDTH + 1e-6 && b.y + b.h <= HEIGHT + 1e-6).toBe(true);
        expect(boxes.some((o, j) => j > i && cross(b, o))).toBe(false);
        expect(dots.some((o) => cross(b, o))).toBe(false);
      }
      const next = random(seed + 1000);
      const shuffled = [...marks].sort(() => next() - 0.5);
      expect(placeLabels({ ...input, marks: shuffled })).toEqual(at);
    }
  });
  it('stand next to their mark with no line, and draw a line when they had to move away', () => {
    const one = placeLabels({ marks: [{ id: 'a', x: 100, y: 100, w: 80, h: 36 }], keep: [], width: 400, height: 300 });
    expect(one.a).toMatchObject({ side: 'r', line: null });
    const edge = placeLabels({ marks: [{ id: 'a', x: 390, y: 150, w: 80, h: 36 }], keep: [], width: 400, height: 300 });
    expect(edge.a!.side).toBe('l');
    const crowd = Array.from({ length: 9 }, (_, i) => ({
      id: 'c' + i,
      x: 180 + (i % 3) * 22,
      y: 130 + Math.floor(i / 3) * 22,
      w: 80,
      h: 36,
    }));
    const at = placeLabels({ marks: crowd, keep: [], width: 600, height: 400 });
    expect(Object.values(at).some((l) => l.line)).toBe(true);
  });
  it('still answer when there is no room', () => {
    const marks = Array.from({ length: 6 }, (_, i) => ({ id: 'n' + i, x: 30 + i, y: 20, w: 90, h: 36 }));
    expect(Object.keys(placeLabels({ marks, keep: [], width: 100, height: 60 }))).toHaveLength(6);
  });
});
