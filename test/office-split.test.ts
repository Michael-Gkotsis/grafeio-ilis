// The soldiers and the cadre of each office of a total (core/org/officeSplit.ts): they add up to the ΗΚΑΙ of each office.
import { describe, expect, it } from 'vitest';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { splitByOffice, totalRow } from '../src/core/org';
import { DAYS, SELF, world } from './support/joined-world';

describe('splitByOffice', () => {
  it.each([1, 2, 3])('seed %i: soldiers + στελέχη = «Δύναμη» of each office alone', (seed) => {
    const { all, joined } = world(seed);
    for (const d of DAYS.slice(0, 5)) {
      const own = all[0];
      const split = splitByOffice(joined, d, { id: SELF, state: own.state });
      expect([...split.keys()].sort()).toEqual(all.map((o) => o.office.id).sort());
      for (const o of all) {
        const s = split.get(o.office.id)!;
        expect(s.soldiers + s.cadre, o.office.name + ' ' + d).toBe(hkaiCounts(o.state, d).total);
      }
    }
  });
  it('counts the typed cadre numbers as στελέχη', () => {
    const { all, joined } = world(1);
    const typed = all.find((o) => o.office.id === 'c3')!;
    expect(typed.state.cadreList).toEqual([]);
    expect(splitByOffice(joined, DAYS[0]).get('c3')!.cadre).toBeGreaterThan(0);
  });
  it('takes the own office from its live state, and drops it when it has nobody', () => {
    const { all, joined } = world(2);
    const live = { ...all[0].state, people: all[0].state.people.map((p, i) => (i ? p : { ...p, active: false })) };
    const before = splitByOffice(joined, DAYS[0], { id: SELF, state: all[0].state }).get(SELF)!;
    const after = splitByOffice(joined, DAYS[0], { id: SELF, state: live }).get(SELF)!;
    expect(before.soldiers - after.soldiers).toBeLessThanOrEqual(1);
    const empty = { ...live, people: [], cadreList: [], settings: { ...live.settings, cadre: {} } };
    expect(splitByOffice(joined, DAYS[0], { id: SELF, state: empty }).has(SELF)).toBe(false);
  });
  it('gives nothing for a state that is not joined', () => {
    expect(splitByOffice(world(1).all[1].state, DAYS[0]).size).toBe(0);
  });
});

describe('totalRow', () => {
  const row = { total: 4, apo: 1, kol: 0, avail: 3, guardsN: 0 };
  it('adds the lines with numbers, and is null when none has', () => {
    expect(totalRow([{ row, last: {} }, { row, self: true }, { row: null }, { row, sub: [{}] }])?.total).toBe(12);
    expect(totalRow([{ row }])).toBeNull();
  });
});
