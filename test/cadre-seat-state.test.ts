// A cadre member on a guard seat («Μόνο στελέχη») is on duty on every page, as in the ΗΚΑΙ.
import { describe, expect, it } from 'vitest';
import { cadreStateOn } from '../src/core/cadre/cadre';
import { cadreDay, countOf } from '../src/core/cadre/cadreDay';
import { postsOf } from '../src/core/duty/posts';
import { hkaiCounts } from '../src/shared/rules';
import { fakeState } from './fixtures';

const DAY = '2027-01-12';

function state() {
  const s = fakeState(5);
  s.cadreList = [
    { id: 'c1', pid: -1, rank: 'Λοχίας', hk: 'Λοχίες', last: 'ΑΛΦΑ', first: 'Α', active: true },
    { id: 'c2', pid: -2, rank: 'Λοχίας', hk: 'Λοχίες', last: 'ΒΗΤΑ', first: 'Β', active: true },
  ];
  const post = postsOf(s.settings)[0];
  s.guards[DAY] = { [post.k]: -1 };
  return { s, post };
}

describe('cadre on a seat', () => {
  it('has the duty column of the ΗΚΑΙ on the cadre screens', () => {
    const { s, post } = state();
    const st = cadreStateOn(s, 'c1', DAY);
    expect(st?.col).toBe('yp');
    expect(st?.group).toBe('kol');
    expect(st?.label).toBe(post.label);
    expect(st?.roster).toBe(true);
    expect(cadreStateOn(s, 'c2', DAY)).toBeUndefined();
    const n = countOf(cadreDay(s, DAY).members);
    expect([n.total, n.present, n.kol]).toEqual([2, 1, 1]);
    expect(hkaiCounts(s, DAY).cadre.yp?.map((c) => c.id)).toEqual(['c1']);
  });

  it('a declared kind with no column does not hide the duty', () => {
    const { s } = state();
    s.cadreAbs = [{ id: 'a', cid: 'c1', kind: 'Πουθενά', from: DAY, to: DAY }];
    expect(cadreStateOn(s, 'c1', DAY)?.col).toBe('yp');
  });
});
