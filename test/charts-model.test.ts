// The pure part of the chart kit (shared/ui/charts/model): ticks, Greek numbers, label spread, colour by key, fold to «Άλλα».
import { describe, expect, it } from 'vitest';
import { labelLines } from '../src/renderer/shared/ui/charts/ColumnLabel';
import { spreadLabels } from '../src/renderer/shared/ui/charts/model/labels';
import {
  bandLayout,
  fmtDM,
  fmtNum,
  fmtPercent,
  fmtSigned,
  lineDomain,
  linearMap,
  niceTicks,
} from '../src/renderer/shared/ui/charts/model/scale';
import { colourSeries, OTHER_KEY, type Series } from '../src/renderer/shared/ui/charts/model/series';
import { seriesTable } from '../src/renderer/shared/ui/charts/model/tables';

const mk = (key: string, values: (number | null)[]): Series => ({ key, name: key.toUpperCase(), values });

describe('niceTicks', () => {
  it('starts at 0 and ends at or above the top, in equal steps', () => {
    expect(niceTicks(23)).toEqual({ ticks: [0, 10, 20, 30], min: 0, max: 30 });
    expect(niceTicks(8)).toEqual({ ticks: [0, 2, 4, 6, 8], min: 0, max: 8 });
    expect(niceTicks(100).ticks).toEqual([0, 25, 50, 75, 100]);
  });
  it('gives a usable axis for zero and negative tops', () => {
    expect(niceTicks(0).ticks).toEqual([0, 1]);
    expect(niceTicks(-3).max).toBe(1);
  });
  it('puts no tick between two whole numbers when the values are counts', () => {
    expect(niceTicks(1, 4, 0, true).ticks).toEqual([0, 1]);
    expect(niceTicks(2, 4, 0, true).ticks).toEqual([0, 1, 2]);
    expect(niceTicks(23, 4, 0, true)).toEqual(niceTicks(23));
    expect(lineDomain([0, 1, 0]).ticks).toEqual([0, 1]);
    expect(lineDomain([0, 0.7]).ticks).toEqual([0, 0.2, 0.4, 0.6, 0.8]);
  });
  it('keeps decimals clean and honours a bottom above 0 (a line)', () => {
    expect(niceTicks(0.3).ticks).toEqual([0, 0.1, 0.2, 0.3, 0.4].slice(0, niceTicks(0.3).ticks.length));
    expect(niceTicks(100, 4, 80).ticks).toEqual([80, 85, 90, 95, 100]);
  });
});

describe('Greek numbers', () => {
  it('uses a decimal comma and dots between thousands', () => {
    expect(fmtNum(5.3)).toBe('5,3');
    expect(fmtNum(5)).toBe('5');
    expect(fmtNum(1234)).toBe('1.234');
    expect(fmtNum(1234567.25, 2)).toBe('1.234.567,25');
    expect(fmtNum(5.25)).toBe('5,3');
    expect(fmtNum(0)).toBe('0');
    expect(fmtNum(-2)).toBe('−2');
    expect(fmtNum(-0.01)).toBe('0');
  });
  it('writes percent and signed change', () => {
    expect(fmtPercent(93)).toBe('93%');
    expect(fmtPercent(92.5)).toBe('92,5%');
    expect(fmtSigned(6)).toBe('+6');
    expect(fmtSigned(-2)).toBe('−2');
    expect(fmtSigned(0)).toBe('0');
    expect(fmtDM(5, 12)).toBe('05/12');
  });
});

describe('geometry', () => {
  it('maps linearly and handles a flat domain', () => {
    const f = linearMap(0, 10, 100, 200);
    expect([f(0), f(5), f(10)]).toEqual([100, 150, 200]);
    expect(linearMap(3, 3, 0, 10)(3)).toBe(5);
  });
  it('lays out equal bands', () => {
    const b = bandLayout(4, 200, 10);
    expect([b.slot, b.start(1), b.center(1)]).toEqual([50, 60, 85]);
  });
});

describe('labelLines', () => {
  it('keeps two lines, and three when a name needs them', () => {
    expect(labelLines(['1ος Λόχος'], 100, 6)).toBe(2);
    expect(labelLines(['1ος Λόχος', 'Λόχος Διοίκησης και Υποστήριξης'], 80, 6)).toBe(3);
  });
});

describe('spreadLabels', () => {
  const gap = 14;
  const apart = (ys: number[]) =>
    [...ys].sort((a, b) => a - b).every((v, i, a) => i === 0 || v - a[i - 1] >= gap - 1e-9);
  it('leaves labels that already have room', () => {
    expect(spreadLabels([10, 50, 90], gap, 0, 200)).toEqual([10, 50, 90]);
  });
  it('pushes touching labels apart and keeps their order and the answer order', () => {
    const out = spreadLabels([100, 101, 100.5], gap, 0, 300);
    expect(apart(out)).toBe(true);
    expect(out[0]).toBeLessThan(out[2]);
    expect(out[2]).toBeLessThan(out[1]);
  });
  it('stays inside the limits and shrinks the gap when it must', () => {
    const out = spreadLabels([198, 199, 200], gap, 0, 200);
    expect(Math.max(...out)).toBeLessThanOrEqual(200);
    expect(apart(out)).toBe(true);
    const tight = spreadLabels([5, 5, 5, 5], gap, 0, 20);
    expect(Math.min(...tight)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...tight)).toBeLessThanOrEqual(20);
  });
  it('handles none and one', () => {
    expect(spreadLabels([], gap, 0, 10)).toEqual([]);
    expect(spreadLabels([3], gap, 0, 10)).toEqual([3]);
  });
});

describe('colourSeries', () => {
  const keys = ['a', 'b', 'c', 'd', 'e', 'f'];
  const all = keys.map((k, i) => mk(k, [i + 1, 1]));
  it('gives slots 1-4 by key order and folds the rest into one «Άλλα» (sum)', () => {
    const out = colourSeries(all, keys, 'sum');
    expect(out.map((s) => [s.key, s.slot])).toEqual([
      ['a', 1],
      ['b', 2],
      ['c', 3],
      ['d', 4],
      [OTHER_KEY, 'other'],
    ]);
    expect(out[4].name).toBe('Άλλα');
    expect(out[4].values).toEqual([5 + 6, 2]);
  });
  it('folds rates by mean', () => {
    expect(colourSeries(all, keys, 'mean')[4].values).toEqual([5.5, 1]);
  });
  it('keeps the colour of a key when another series is filtered out', () => {
    const slots = (s: Series[]) => Object.fromEntries(colourSeries(s, keys).map((x) => [x.key, x.slot]));
    const before = slots(all.slice(0, 4));
    const after = slots(all.slice(0, 4).filter((s) => s.key !== 'b'));
    expect(after).toEqual({ a: 1, c: 3, d: 4 });
    expect(before.c).toBe(after.c);
    expect(before.d).toBe(after.d);
  });
  it('never invents a 5th hue and ignores nulls when folding', () => {
    const out = colourSeries([...all.slice(0, 4), mk('e', [null, null]), mk('f', [null, 2])], keys);
    expect(out.filter((s) => typeof s.slot === 'number').length).toBe(4);
    expect(out[4].values).toEqual([null, 2]);
  });
  it('puts a key that the list does not know after the known ones', () => {
    const out = colourSeries([mk('z', [1]), mk('a', [1])], ['a']);
    expect(out.map((s) => [s.key, s.slot])).toEqual([
      ['a', 1],
      ['z', 2],
    ]);
  });
});

describe('seriesTable', () => {
  it('holds the same numbers in Greek style, with a total on request', () => {
    const t = seriesTable('Μέρα', ['01/12', '02/12'], [mk('a', [1.5, null]), mk('b', [2, 3])], true);
    expect(t.head).toEqual(['Μέρα', 'A', 'B', 'Σύνολο']);
    expect(t.rows).toEqual([
      ['01/12', '1,5', '2', '3,5'],
      ['02/12', '–', '3', '3'],
    ]);
  });
});
