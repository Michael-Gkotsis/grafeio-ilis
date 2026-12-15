// PR 2.22 «Οπλισμός»: the numbers agree, one table for new weapons (P-112, P-050, P-253 b).
import { describe, expect, it } from 'vitest';
import { entryPlan } from '../src/core/weapons/weaponEntry';
import { weaponsOut, weaponInfo, awayPeople } from '../src/core/weapons/weaponInfo';
import type { Person } from '../src/core/model/person';

const man = (id: number, last: string, weapon = ''): Person =>
  ({ id, last, first: 'Α', active: true, weapon, rank: 'ΣΤΡ' }) as Person;

describe('entryPlan', () => {
  const people = [man(1, 'ΑΛΦΑ'), man(2, 'ΒΗΤΑ'), man(3, 'ΓΑΜΑ', '555001')];
  it('writes number, type and seat for each filled line', () => {
    const p = entryPlan(
      [
        { pid: 1, no: '100200', rack: 'ε', wpos: '3' },
        { pid: 2, no: '' },
      ],
      'G3A3',
      people,
    );
    expect(p.problems).toEqual([]);
    expect(p.changes).toHaveLength(1);
    expect(p.changes[0]).toMatchObject({ pid: 1, weapon: '100200', wtype: 'G3A3' });
  });
  it('refuses a number typed twice or held by another soldier', () => {
    const p = entryPlan(
      [
        { pid: 1, no: '7001' },
        { pid: 2, no: '7001' },
      ],
      '',
      people,
    );
    expect(p.problems).toHaveLength(1);
    const q = entryPlan([{ pid: 1, no: '555001' }], '', people);
    expect(q.problems[0]).toContain('ΓΑΜΑ');
  });
});

describe('weapons out counts weapons', () => {
  it('a man with no weapon number on an armed duty is not a weapon out', () => {
    const people = [man(1, 'ΑΛΦΑ', '100'), man(2, 'ΒΗΤΑ')];
    const info = weaponInfo({ people, settings: { blocks: [] } as never });
    info.out.set(1, 'ΣΚΟΠΟΣ');
    info.out.set(2, 'ΣΚΟΠΟΣ');
    expect(weaponsOut(people, info).map((p) => p.id)).toEqual([1]);
    info.away.set(2, 'ΦΥΛΑΚΙΟ');
    expect(awayPeople(people, info)).toEqual([]);
  });
});
