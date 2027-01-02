// The one rule of the names of buildings and areas on the sketch of the camp: whole, inside or outside.
import { describe, expect, it } from 'vitest';
import { boxNames, type NameRule } from '../src/core/camp/boxNames';
import { placeLabels, type Box } from '../src/core/camp/labels';

// every letter is half as wide as the letter size
const RULE: NameRule = {
  sizes: [12, 10],
  width: (t, size) => [...t].length * size * 0.5,
  line: (size) => size,
  pad: 4,
  padTurned: 18,
};
const BOUNDS = { w: 400, h: 300 };
const one = (text: string, box: Box, avoid: Box[] = []) => boxNames([{ id: 'a', text, box }], avoid, BOUNDS, RULE).a!;

describe('boxNames', () => {
  it('one line inside, smaller letters before a second line', () => {
    expect(one('ΑΠΟΘΗΚΗ', { x: 10, y: 10, w: 60, h: 40 })).toMatchObject({ lines: ['ΑΠΟΘΗΚΗ'], size: 12 });
    expect(one('ΑΠΟΘΗΚΗ', { x: 10, y: 10, w: 44, h: 40 })).toMatchObject({ lines: ['ΑΠΟΘΗΚΗ'], size: 10 });
  });

  it('two lines split at a space, then turned in a tall box', () => {
    expect(one('ΝΕΟ ΜΑΓΕΙΡΕΙΟ', { x: 10, y: 10, w: 66, h: 40 })).toMatchObject({
      lines: ['ΝΕΟ', 'ΜΑΓΕΙΡΕΙΟ'],
      outside: false,
    });
    expect(one('ΑΠΟΘΗΚΗ', { x: 10, y: 10, w: 20, h: 100 })).toMatchObject({ turned: true, w: 12, h: 42 });
  });

  it('outside below, whole, in the normal size; above when there is no place below', () => {
    const text = 'ΑΠΟΘΗΚΗ ΥΛΙΚΟΥ';
    const below = one(text, { x: 100, y: 100, w: 20, h: 20 });
    expect(below).toMatchObject({ lines: [text], size: 12, outside: true, x: 110, y: 128 });
    expect(one(text, { x: 100, y: 280, w: 20, h: 20 }).y).toBe(272);
    expect(one(text, { x: 100, y: 100, w: 20, h: 20 }, [{ x: 60, y: 122, w: 100, h: 20 }]).y).toBe(92);
    // at the edge of the sketch it moves in
    expect(one(text, { x: 0, y: 100, w: 20, h: 20 }).x).toBe(42);
  });

  it('two outside names keep clear of each other', () => {
    const at = boxNames(
      [
        { id: 'a', text: 'ΠΡΩΤΟ ΟΙΚΗΜΑ', box: { x: 100, y: 100, w: 12, h: 10 } },
        { id: 'b', text: 'ΔΕΥΤΕΡΟ ΟΙΚΗΜΑ', box: { x: 130, y: 100, w: 12, h: 10 } },
      ],
      [],
      BOUNDS,
      RULE,
    );
    expect(at.a!.y).toBeGreaterThan(110);
    expect(at.b!.y).toBeLessThan(100);
  });

  it('no label of a duty place covers an outside name', () => {
    const block = [{ x: 108, y: 80, w: 120, h: 40 }];
    const at = placeLabels({
      marks: [{ id: 'm', x: 100, y: 100, w: 80, h: 20 }],
      keep: [],
      block,
      ...{ width: 400, height: 300 },
    }).m!;
    const clear = at.x + 80 <= 108 || at.x >= 228 || at.y + 20 <= 80 || at.y >= 120;
    expect(clear).toBe(true);
  });
});
