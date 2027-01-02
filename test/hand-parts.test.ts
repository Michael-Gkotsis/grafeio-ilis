// The rows of «Υπηρεσίες του μήνα με το χέρι» that are on the page (pages/guard/model/handParts.ts).
import { describe, expect, it } from 'vitest';
import { firstParts, PART, partRuns, partsInView, ROW_PX } from '../src/renderer/pages/guard/model/handParts';

const px = PART * ROW_PX;

describe('«Γράψε με το χέρι…»: which rows are drawn', () => {
  it('the first picture has the rows in view, one more part and the last part', () => {
    expect([...firstParts(180, px * 2)]).toEqual([0, 1, 2, 29]);
    expect([...firstParts(PART * 2, px * 9)]).toEqual([0, 1]);
    expect([...firstParts(0, px)]).toEqual([]);
  });
  it('a scroll adds the parts near it, and no drawn part leaves', () => {
    const first = firstParts(180, px * 2);
    const next = partsInView(first, 180, px * 10, px * 2);
    expect([...next].sort((a, b) => a - b)).toEqual([0, 1, 2, 8, 9, 10, 11, 12, 13, 14, 29]);
    expect(partsInView(next, 180, px * 10, px * 2)).toBe(next);
  });
  it('the pieces hold every row once, in order', () => {
    const rows = 178;
    const runs = partRuns(rows, new Set([0, 1, 2, 29]));
    expect(runs).toEqual([
      { from: 0, to: 18, drawn: true },
      { from: 18, to: 174, drawn: false },
      { from: 174, to: 178, drawn: true },
    ]);
    expect(partRuns(rows, new Set())).toEqual([{ from: 0, to: rows, drawn: false }]);
    expect(partRuns(0, new Set())).toEqual([]);
  });
});
