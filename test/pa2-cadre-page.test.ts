// PA.2: which status page a cadre status belongs to (`cadrePageOf`).
// Purpose: pins the rule of Michael's Q9 answer: ey / nos = Ιατρικά, tim = Ποινές, ka / an / eid = Άδειες, every other column
//   (and an own or empty one) = Κινήσεις; and that every base kind of `CADRE_ABS` has a page.
// Does NOT: draw anything (test/pa2-who-screen.test.ts does).
// Covering: src/core/cadre/cadrePage.ts.
import { describe, expect, it } from 'vitest';
import { cadrePageOf } from '../src/core/cadre/cadrePage';
import { CADRE_ABS } from '../src/core/model/cadreRecord';

describe('cadrePageOf', () => {
  it('ey and nos are medical', () => {
    expect(cadrePageOf('ey')).toBe('med');
    expect(cadrePageOf('nos')).toBe('med');
  });
  it('tim is a penalty', () => {
    expect(cadrePageOf('tim')).toBe('pun');
  });
  it('ka, an and eid are leaves', () => {
    for (const col of ['ka', 'an', 'eid']) expect(cadrePageOf(col)).toBe('leave');
  });
  it('every other column says where the member is now: a move', () => {
    for (const col of ['os', 'mag', 'sid', 'kin', 'prat', 'fp', 'fyl', 'apal', 'ekp', 'allh', 'yp', 'adik'])
      expect(cadrePageOf(col), col).toBe('kin');
  });
  it('an own column and an empty column are moves', () => {
    expect(cadrePageOf('own:abc')).toBe('kin');
    expect(cadrePageOf('')).toBe('kin');
    expect(cadrePageOf(undefined)).toBe('kin');
  });
  it('the lists argument changes nothing', () => {
    expect(cadrePageOf('ka', {})).toBe('leave');
  });
  it('every base kind has a page, and the kinds of one column share it', () => {
    const pages = CADRE_ABS.map(([code, , col]) => [code, cadrePageOf(col)]);
    expect(pages.every(([, p]) => ['med', 'pun', 'leave', 'kin'].includes(p as string))).toBe(true);
    expect(Object.fromEntries(pages).amd).toBe('leave');
    expect(Object.fromEntries(pages).other).toBe('kin');
  });
});
