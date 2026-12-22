// The people table of a form (`ana`): the pure part. The questions a table asks, the join by the key of the person, the union
// of the groups of conditions (Ή), the group lines and their sums, the order, the «—» of a division by 0 and the bar, all on
// the real engine; and the questions an own field asks.
import { describe, expect, it } from 'vitest';
import type { AppState } from '../src/core/model/state';
import { checkQuery, runQuery } from '../src/core/analytics/query';
import type { Query, Term } from '../src/core/analytics/types';
import { colWord, ownCols } from '../src/core/analytics/peopleCols';
import { peopleAsks } from '../src/core/analytics/peopleAsk';
import {
  NAME_COL,
  defaultPeople,
  fieldChoices,
  fieldCol,
  numCatalog,
  type PeopleDef,
} from '../src/core/analytics/peopleDef';
import { buildPeople, peopleWord, type Answer } from '../src/core/analytics/peopleTable';
import { trialQueries } from '../src/core/analytics/trialQueries';
import { person, world } from './support/analyses-people-world';

const RANGE = { from: '2026-12-01' as const, to: '2026-12-15' as const };
const answerOf =
  (s: AppState): Answer =>
  (q: Query) => {
    const r = runQuery(s, q);
    return r.ok ? r : null;
  };
const viewOf = (s: AppState, d: PeopleDef) => buildPeople(d, answerOf(s), s);
const D = (o: Partial<PeopleDef> = {}): PeopleDef => ({ ...defaultPeople('people', RANGE), ...o });
const DIV: Term = {
  t: 'op',
  op: 'div',
  a: { t: 'leaf', source: 'duties', measure: { kind: 'count' }, only: [{ op: 'is', field: 'filled', value: true }] },
  b: { t: 'leaf', source: 'status', measure: { kind: 'sum', field: 'days' } },
};

describe('the questions of a table', () => {
  it('asks the people, each person field once, and a number for each number column, all accepted by the engine', () => {
    const asks = peopleAsks(D());
    expect(asks).toHaveLength(3);
    expect(asks[0].by).toEqual([{ field: '$who' }]);
    expect(asks[1].by).toEqual([{ field: 'room' }]);
    expect(asks[2].source).toBe('duties');
    for (const q of asks) expect(checkQuery(q)).toBeNull();
    // a group field that is also a column is asked once
    expect(peopleAsks(D({ groupBy: 'room' })).filter((q) => q.by?.[0].field === 'room')).toHaveLength(1);
  });
  it('one question for each group of conditions; none when `only` gives the people', () => {
    const d = D({ groups: [[{ op: 'is', field: 'room', value: 1 }], [{ op: 'is', field: 'room', value: 2 }]] });
    expect(peopleAsks(d).filter((q) => q.by?.[0].field === '$who' && q.source === 'people')).toHaveLength(2);
    expect(peopleAsks({ ...d, only: ['p:1'] }).some((q) => q.source === 'people' && q.by?.[0].field === '$who')).toBe(
      false,
    );
  });
  it('every ready number column of both sources is a question the engine runs', () => {
    for (const src of ['people', 'cadre'] as const)
      for (const n of numCatalog(src)) {
        const d = { ...D(), source: src, cols: [n.col] };
        const q = peopleAsks(d).at(-1) as Query;
        expect(checkQuery(q), n.col.id).toBeNull();
        expect(runQuery(world(), q).ok, n.col.id).toBe(true);
      }
  });
  it('offers person fields that can be a group, never a number field, and the office only in «Όλη η Μονάδα»', () => {
    const keys = fieldChoices('people', false).map((f) => f.key);
    expect(keys).toContain('room');
    expect(keys).not.toContain('monthMax');
    expect(keys).not.toContain('office');
    expect(fieldChoices('people', true).map((f) => f.key)).toContain('office');
  });
});

describe('the join by the key of the person', () => {
  it('has a row for every soldier in the strength, with the room, the duties and a bar', () => {
    const v = viewOf(world(), D({ groupBy: null, order: null }));
    expect(v.people).toBe(5);
    expect(v.ready).toBe(true);
    expect(v.heads).toEqual(['Βαθμός και όνομα', 'Θάλαμος', 'Υπηρεσίες (πλήθος)']);
    const rows = v.groups[0].rows;
    const by = (k: string) => rows.find((r) => r.key === k)?.cells;
    expect(by('p:1')?.map((c) => c.text)).toEqual(['Θ1', '2']);
    expect(by('p:4')?.map((c) => c.text)).toEqual(['Θ2', '1']);
    expect(by('p:5')?.[0].text).toBe('—');
    // the bar: the most duties = 1, half as many = 0.5
    expect(by('p:1')?.[1].bar).toBe(1);
    expect(by('p:4')?.[1].bar).toBe(0.5);
  });
  it('a person with no row in a number question has 0; a column that is not answered yet shows «—» and the table is not ready', () => {
    const s = world();
    const d = D({ cols: [numCatalog('people')[2].col], groupBy: null, order: null, bar: null });
    const v = viewOf(s, d);
    expect(v.groups[0].rows.find((r) => r.key === 'p:3')?.cells[0].text).toBe('0');
    expect(v.groups[0].rows.find((r) => r.key === 'p:1')?.cells[0].text).toBe('5');
    const half = buildPeople(d, (q) => (q.source === 'people' ? (runQuery(s, q) as never) : null), s);
    expect(half.ready).toBe(false);
    expect(half.groups[0].rows[0].cells[0].text).toBe('—');
  });
  it('the names come from the state: rank and name', () => {
    const v = viewOf(world(), D({ groupBy: null }));
    expect(v.groups[0].rows.map((r) => r.name)).toContain('ΣΤΡ ΕΠΩΝΥΜΟ1 ΟΝΟΜΑ');
  });
});

describe('groups of conditions (Ή)', () => {
  it('a person goes in when he fits all the conditions of ANY group: the union, each person once', () => {
    const room1 = [{ op: 'is' as const, field: 'room', value: 1 }];
    const armedOrRoom2 = [
      [{ op: 'is' as const, field: 'si', value: 'Ι3 ΕΝΟΠΛΟΣ' }],
      [{ op: 'is' as const, field: 'room', value: 2 }],
    ];
    expect(viewOf(world(), D({ groups: [room1], groupBy: null })).people).toBe(2);
    const v = viewOf(world(), D({ groups: armedOrRoom2, groupBy: null, order: null }));
    expect(v.groups[0].rows.map((r) => r.key).sort()).toEqual(['p:1', 'p:3', 'p:4']);
    // the same man in both groups counts once
    const twice = viewOf(world(), D({ groups: [room1, room1], groupBy: null }));
    expect(twice.people).toBe(2);
  });
  it('the conditions of one group are AND; the engine filters stay AND only', () => {
    const v = viewOf(
      world(),
      D({
        groups: [
          [
            { op: 'is', field: 'room', value: 1 },
            { op: 'is', field: 'si', value: 'Ι3 ΕΝΟΠΛΟΣ' },
          ],
        ],
        groupBy: null,
      }),
    );
    expect(v.groups[0].rows.map((r) => r.key)).toEqual(['p:1']);
  });
  it('`only` gives the people and the conditions wait', () => {
    const d = D({ only: ['p:2', 'p:4'], groups: [[{ op: 'is', field: 'room', value: 1 }]], groupBy: null });
    expect(viewOf(world(), d).people).toBe(2);
    const all = { ...d, only: undefined };
    expect(viewOf(world(), all).people).toBe(2); // room 1: the two of room 1
    expect(
      viewOf(world(), all)
        .groups[0].rows.map((r) => r.key)
        .sort(),
    ).toEqual(['p:1', 'p:2']);
  });
});

describe('groups, lines and order', () => {
  it('a group by room has the line «Θ1 · 2 άτομα · 4 υπηρεσίες · μ.ό. 2,0» and the empty room is last', () => {
    const v = viewOf(world(), D({ order: null }));
    expect(v.groups.map((g) => g.title)).toEqual(['Θ1', 'Θ2', '—']);
    expect(v.groups[0].line).toBe('Θ1 · 2 άτομα · 4 υπηρεσίες · μ.ό. 2,0');
    expect(v.groups[1].line).toBe('Θ2 · 2 άτομα · 3 υπηρεσίες · μ.ό. 1,5');
    expect(v.groups[2].line).toBe('— · 1 άτομο · 2 υπηρεσίες · μ.ό. 2,0');
    expect(v.groups[0].sums).toEqual([null, 4]);
  });
  it('the sums are the cells added and the groups hold every person once', () => {
    const v = viewOf(world(12), D({ order: null }));
    expect(v.groups.reduce((n, g) => n + g.rows.length, 0)).toBe(v.people);
    for (const g of v.groups) expect(g.sums[1]).toBe(g.rows.reduce((a, r) => a + (r.cells[1].num ?? 0), 0));
  });
  it('orders the people by a column up or down, ties by name, and the groups by their sum for a number column', () => {
    const down = viewOf(world(), D({ groupBy: null, order: { col: 'n:duties', dir: 'desc' } }));
    expect(down.groups[0].rows.map((r) => r.key).at(-1)).toBe('p:4');
    const up = viewOf(world(), D({ groupBy: null, order: { col: 'n:duties', dir: 'asc' } }));
    expect(up.groups[0].rows[0].key).toBe('p:4');
    const g = viewOf(world(), D({ order: { col: 'n:duties', dir: 'asc' } }));
    expect(g.groups.map((x) => x.title)).toEqual(['—', 'Θ2', 'Θ1']);
    const gd = viewOf(world(), D({ order: { col: 'n:duties', dir: 'desc' } }));
    expect(gd.groups.map((x) => x.title)).toEqual(['Θ1', 'Θ2', '—']);
    const byName = viewOf(world(), D({ groupBy: null, order: { col: NAME_COL, dir: 'desc' } }));
    expect(byName.groups[0].rows[0].key).not.toBe(
      viewOf(world(), D({ groupBy: null, order: { col: NAME_COL, dir: 'asc' } })).groups[0].rows[0].key,
    );
  });
  it('a room sorts as a number (room 10 after room 9) and an empty value is last in both directions', () => {
    const s = world(5);
    s.people = [...s.people, person(20, { room: 10 }), person(21, { room: 9 })];
    const d = D({ groupBy: null, cols: [fieldCol('room')], bar: null });
    for (const dir of ['asc', 'desc'] as const) {
      const rows = viewOf(s, { ...d, order: { col: 'f:room', dir } }).groups[0].rows;
      expect(rows.at(-1)?.cells[0].text).toBe('—');
    }
    const asc = viewOf(s, { ...d, order: { col: 'f:room', dir: 'asc' } }).groups[0].rows.map((r) => r.cells[0].text);
    expect(asc.indexOf('Θ9')).toBeLessThan(asc.indexOf('Θ10'));
  });
});

describe('an own field «ανά άτομο»', () => {
  const own = ownCols([
    { id: 'dd', kind: 'field', name: 'Υπηρεσίες ανά μέρα άδειας', per: 'person', expr: DIV, dec: 2 },
  ])[0];
  it('shows «—» for a person with no value (÷ 0), never 0, and the value the way the field says', () => {
    const v = viewOf(world(), D({ groupBy: null, cols: [own], bar: null, order: null }));
    const cell = (k: string) => v.groups[0].rows.find((r) => r.key === k)?.cells[0];
    expect(cell('p:1')?.text).toBe('0,40'); // 2 duties ÷ 5 days
    expect(cell('p:3')?.text).toBe('—'); // 0 days of leave
    expect(cell('p:3')?.num).toBeNull();
    expect(cell('p:5')?.text).toBe('—');
  });
  it('an empty value is last in the order, and the line takes the mean of the people who have a value', () => {
    const d = D({ cols: [own], groupBy: 'room', bar: null, order: { col: own.id, dir: 'asc' } });
    const v = viewOf(world(), d);
    const g = v.groups.find((x) => x.title === 'Θ2');
    expect(g?.rows.every((r) => r.cells[0].text === '—')).toBe(true);
    expect(v.groups[0].line).not.toContain('μ.ό. 0,0');
    expect(colWord('people', own)).toBe('Υπηρεσίες ανά μέρα άδειας');
  });
  it('only the fields «ανά άτομο» become columns', () => {
    expect(ownCols([{ id: 't', kind: 'field', name: 'x', per: 'total', expr: DIV }])).toEqual([]);
  });
});

describe('the questions of an own field', () => {
  it('asks the formula and each source, cut by the person or by the day', () => {
    const person = trialQueries(DIV, 'person', 'Υπηρεσίες ανά μέρα άδειας', RANGE);
    expect(person.main.by).toEqual([{ field: '$who' }]);
    expect(person.leaves.map((q) => q.source)).toEqual(['duties', 'status']);
    // A total is by day, so every source must have a day: «Υπηρεσίες ÷ Μέρες περιόδου».
    const total = trialQueries(
      { t: 'op', op: 'div', a: DIV.t === 'op' ? DIV.a : DIV, b: { t: 'days' } },
      'total',
      'x',
      RANGE,
    );
    expect(total.main.by).toEqual([{ field: 'day', by: 'day' }]);
    expect(total.leaves.map((q) => q.source)).toEqual(['duties']);
    const asked = [person.main, total.main, ...person.leaves, ...total.leaves];
    for (const q of asked) expect(runQuery(world(), q).ok).toBe(true);
  });
  it('says people in Greek', () => {
    expect(peopleWord(1)).toBe('1 άτομο');
    expect(peopleWord(134)).toBe('134 άτομα');
  });
});
