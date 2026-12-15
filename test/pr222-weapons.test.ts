// PR 2.22 «Οπλισμός»: the numbers agree, one table for new weapons (P-112, P-050, P-253 b).
import { describe, expect, it } from 'vitest';
import { entryPlan } from '../src/core/weapons/weaponEntry';
import { weaponsOut, weaponInfo, awayPeople } from '../src/core/weapons/weaponInfo';
import type { Person } from '../src/core/model/person';
import { emptyState } from '../src/core/model/state';
import { emptyWpn } from '../src/core/excel-in/weaponUnit';
import type { RawSheet } from '../src/core/excel-in/roster';
import { resolveWeapons } from '../src/core/excel-in/weaponUnitResolve';
import type { WeaponProfile } from '../src/core/model/tplStore';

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

describe('weapons file of the unit: rack and seat columns, namesakes by room (P-048, P-049)', () => {
  const person = (id: number, last: string, first: string, room: number): Person =>
    ({
      id,
      rank: 'ΣΤΡ',
      last,
      first,
      father: 'ΠΑΤΗΡ',
      active: true,
      notes: '',
      post: null,
      attached: false,
      room,
    }) as Person;
  const people = [
    person(1, 'ΔΟΚΙΜΟΣ', 'ΓΕΩΡΓΙΟΣ', 3),
    person(2, 'ΔΟΚΙΜΟΣ', 'ΓΕΩΡΓΙΟΣ', 7),
    person(3, 'ΑΛΛΟΣ', 'ΝΙΚΟΛΑΟΣ', 3),
  ];
  const sheet = (rows: string[][]): RawSheet => ({ name: 'ΤΥΦΕΚΙΑ', rows, fx: new Set<string>() });
  const head = ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΘΑΛΑΜΟΣ', 'ΑΡΙΘΜΟΣ ΟΠΛΟΥ', 'ΟΠΛΟΒΑΣΤΟΣ', 'ΘΕΣΗ ΣΤΟΝ ΟΠΛΟΒΑΣΤΟ'];
  const rows = [
    head,
    ['1', 'ΣΤΡ', 'ΔΟΚΙΜΟΣ ΓΕΩΡΓΙΟΣ', 'Θ7', '430361', '6', '12'],
    ['2', 'ΣΤΡ', 'ΑΛΛΟΣ ΝΙΚΟΛΑΟΣ', '3', '430362', '6', '13'],
  ];
  const run = () => {
    const s = emptyState();
    const prof: WeaponProfile = { ...emptyWpn(), cols: { room: 'ΘΑΛΑΜΟΣ' } };
    return resolveWeapons({ settings: s.settings, people, cadreList: [], sheets: [sheet(rows)], prof });
  };
  it('the second «Θέση» column is the seat inside the rack (proposed, the user can also pick it)', () => {
    const rz = run();
    expect(rz.read.cols.find((c) => c.text === 'ΘΕΣΗ ΣΤΟΝ ΟΠΛΟΒΑΣΤΟ')?.role).toBe('pos');
    expect(rz.items.map((x) => x.res.seat)).toEqual([
      { rack: '6', wpos: '12' },
      { rack: '6', wpos: '13' },
    ]);
  });
  it('the room column tells the two namesakes apart', () => {
    const h = run().items[0].res.holder;
    expect(h).toMatchObject({ t: 'person', id: 2 });
  });
});
