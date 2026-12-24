// «Αναλύσεις», the filters of a table: a definition without them, `readDef`, the ops, «ή»/«και», `day`, `then`, the
// facts that are also groups and their choices.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  optionsOf,
  readDef,
  runTable,
  type Cond,
  type TableAnswer,
  type TableDef,
} from '../src/core/tableview';
import { roomName } from '../src/core/model/roomNames';
import type { AppState } from '../src/shared/domain';
import { TODAY, WHEN, world } from './support/tableview-world';
import { sampleViews } from './support/sample-views';

let s: AppState;
beforeAll(() => {
  s = world();
});

const ask = (def: TableDef, state: AppState = s): TableAnswer => {
  const r = runTable(state, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const month = { k: 'month' } as const;
const people = (who?: Cond[][], cols = ['pd.duty'], more: Partial<TableDef> = {}): TableDef => ({
  v: 1,
  row: { by: 'person' },
  cols,
  period: month,
  ...(who ? { who } : {}),
  ...more,
});
const pids = (a: TableAnswer) => a.rows.filter((r) => r.kind === 'row').map((r) => r.pid!);
const person = (id: number) => s.people.find((p) => p.id === id)!;

describe('a definition without the new fields', () => {
  it('reads the same and answers the same, with empty lists too', () => {
    for (const v of sampleViews(true)) {
      const read = readDef({ ...v.def, who: [], rows: [[]], hide: [] });
      expect(read.ok && JSON.stringify(read.def)).toBe(JSON.stringify(v.def));
      const a = ask(v.def);
      expect([v.id, 'shown' in a, 'uncut' in a]).toEqual([v.id, false, false]);
      if (read.ok) expect(JSON.stringify(ask(read.def))).toBe(JSON.stringify(a));
    }
  });
});

describe('a date column', () => {
  it('takes a day as the limit, and only a date column does', () => {
    const [early, late, ...none] = pids(ask(people()));
    const inOn: Record<number, string | undefined> = { [early]: '2026-10-01', [late]: '2026-12-01' };
    const st = { ...s, people: s.people.map((p) => ({ ...p, inOn: inOn[p.id] })) };
    const by = (op: 'min' | 'max') => pids(ask(people([[{ f: 'f.in', op, v: '2026-11-01' }]]), st));
    expect(none.length).toBeGreaterThan(0);
    expect(by('min')).toEqual([late]);
    expect(by('max')).toEqual([early]);
    expect(runTable(s, people([[{ f: 'pd.duty', op: 'min', v: '2026-11-01' }]]), WHEN).ok).toBe(false);
    expect(runTable(s, people([[{ f: 'f.in', op: 'min', v: 3 }]]), WHEN).ok).toBe(false);
    expect(readDef(people([[{ f: 'f.in', op: 'min', v: 'x' }]])).ok).toBe(false);
  });
});

describe('who', () => {
  const all = () => ask(people());
  const by = (who: Cond[][]) => pids(ask(people(who)));
  const where = (f: (id: number) => boolean) => pids(all()).filter(f);

  it('is / not compare the id of the group: a room number, never its name; no value is the empty id', () => {
    expect(by([[{ f: 'f.room', op: 'is', v: ['1', '2'] }]])).toEqual(where((id) => [1, 2].includes(person(id).room!)));
    expect(by([[{ f: 'f.room', op: 'not', v: ['1'] }]])).toEqual(where((id) => person(id).room !== 1));
    expect(by([[{ f: 'f.room', op: 'is', v: [''] }]])).toEqual(where((id) => person(id).room == null));
    const named = { ...s, settings: { ...s.settings, rooms: { n: 8, per: 4, names: ['Γραφείο'] } } };
    const r = ask(people([[{ f: 'f.room', op: 'is', v: ['1'] }]], ['f.room']), named);
    expect(pids(r)).toEqual(where((id) => person(id).room === 1));
    expect(r.rows[0].cells[0]).toBe(roomName(named.settings, 1));
    const rank = s.people[0].rank;
    expect(by([[{ f: 'f.rank', op: 'is', v: [rank] }]])).toEqual(where((id) => person(id).rank === rank));
  });
  it('min / max / yes / no on numbers and on values', () => {
    const duty = new Map(all().rows.map((r) => [r.pid!, r.cells[0] as number]));
    expect(by([[{ f: 'pd.duty', op: 'min', v: 3 }]])).toEqual(where((id) => duty.get(id)! >= 3));
    expect(by([[{ f: 'pd.duty', op: 'max', v: 2 }]])).toEqual(where((id) => duty.get(id)! <= 2));
    const diff = ask(people(undefined, ['pd.diff']));
    const values = new Map(diff.rows.map((r) => [r.pid!, r.cells[0]]));
    // a null number passes neither
    expect(by([[{ f: 'pd.diff', op: 'min', v: -1e6 }]])).toEqual(where((id) => values.get(id) !== null));
    expect(by([[{ f: 'pd.diff', op: 'max', v: 1e6 }]])).toEqual(where((id) => values.get(id) !== null));
    expect(by([[{ f: 'f.room', op: 'no' }]])).toEqual(where((id) => person(id).room == null));
    expect(by([[{ f: 'f.room', op: 'yes' }]])).toEqual(where((id) => person(id).room != null));
  });
  it('«και» inside a group, «ή» between groups', () => {
    const a: Cond = { f: 'f.room', op: 'is', v: ['1', '2'] };
    const b: Cond = { f: 'pd.duty', op: 'min', v: 2 };
    const [x, y] = [by([[a]]), by([[b]])];
    expect(by([[a, b]])).toEqual(x.filter((id) => y.includes(id)));
    expect(by([[a], [b]])).toEqual(pids(all()).filter((id) => x.includes(id) || y.includes(id)));
  });
  it('a column that does not exist or does not fit is a Greek error', () => {
    const bad = (c: Cond) => runTable(s, people([[c]]), WHEN);
    expect(bad({ f: 'x', op: 'yes' })).toEqual({ ok: false, error: 'Δεν υπάρχει η στήλη «x»' });
    expect(bad({ f: 'str.away', op: 'min', v: 1 })).toMatchObject({ ok: false });
    expect(bad({ f: 'pd.duty', op: 'is', v: ['1'] })).toMatchObject({ ok: false });
    expect(bad({ f: 'duty.empty', op: 'yes' })).toEqual({
      ok: false,
      error: 'Η στήλη «Κενές θέσεις» δεν ξεχωρίζει στρατιώτες',
    });
    const rows: TableDef = { v: 1, row: { by: 'group', key: 'room' }, cols: ['pd.men'], period: month };
    expect(runTable(s, { ...rows, rows: [[{ f: 'f.rank', op: 'min', v: 1 }]] }, WHEN)).toMatchObject({ ok: false });
  });
});

describe('the facts that are groups', () => {
  it('each new fact shows the label of the group, null with none, and every column has its kind', () => {
    const cols = ['f.room', 'f.platoon', 'f.si', 'f.spec', 'f.eid', 'f.post', 'f.role'];
    const t = { ...s, people: s.people.map((p) => (p.id === 2 ? { ...p, eid: 'ΟΔΗΓΟΣ', post: null } : p)) };
    const r = ask(people(undefined, cols), t);
    const row = r.rows.find((x) => x.pid === 2)!;
    expect(row.cells[4]).toBe('ΟΔΗΓΟΣ');
    expect(row.cells[5]).toBeNull();
    const none = r.rows.find((x) => x.pid === 7)!;
    expect(none.cells.slice(0, 2)).toEqual([null, null]);
    for (const key of ['eid', 'spec', 'post', 'role'] as const)
      expect(ask({ v: 1, row: { by: 'group', key }, cols: ['pd.men'], period: month }, t).rows.length).toBeGreaterThan(
        0,
      );
  });
  it('the choices of a text column count the strength of the day, in the order of the groups', () => {
    const rooms = optionsOf(s, 'f.room', TODAY);
    const men = ask({ v: 1, row: { by: 'group', key: 'room' }, cols: ['pd.men'], period: { k: 'today' } });
    expect(rooms.map((o) => [o.label, o.n])).toEqual(men.rows.map((r) => [r.label, r.cells[0]]));
    expect(rooms.at(-1)).toMatchObject({ id: '', label: 'Χωρίς θάλαμο' });
    expect(optionsOf(s, 'pd.duty', TODAY)).toEqual([]);
    expect(optionsOf({ ...s, settings: { ...s.settings, rooms: { n: 0, per: 0 } } }, 'f.room', TODAY)).toEqual([]);
  });
});

describe('day and then', () => {
  it('a day inside the period is the reference day; outside it, or in a table of days, it is ignored', () => {
    const def = people(undefined, ['dt.last']);
    expect(ask({ ...def, day: '2026-12-03' }).ref).toBe('2026-12-03');
    expect(ask({ ...def, day: '2026-11-03' }).ref).toBe(TODAY);
    expect(ask({ v: 1, row: { by: 'day' }, cols: ['str.total'], period: month, day: '2026-12-03' }).ref).toBe(TODAY);
  });
  it('the second column orders the ties of the first, empty values stay last', () => {
    const r = ask(
      people(undefined, ['pd.duty', 'pd.can', 'dt.last'], {
        sort: { col: 'pd.duty', dir: 'down' },
        // biome-ignore lint/suspicious/noThenProperty: `then` is the second sort column of a table
        then: { col: 'dt.last', dir: 'up' },
      }),
    );
    const l = r.rows.map((x) => x.cells);
    for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1], l[i]];
      expect((a[0] as number) >= (b[0] as number)).toBe(true);
      if (a[0] !== b[0]) continue;
      if (a[2] === null) expect(b[2]).toBeNull();
      else if (b[2] !== null) expect((a[2] as number) <= (b[2] as number)).toBe(true);
    }
  });
});

describe('readDef', () => {
  const base = { v: 1, row: { by: 'day' }, cols: ['str.total'], period: month };
  const read = (more: Record<string, unknown>) => readDef({ ...base, ...more });
  it('keeps the new fields and drops empty groups and empty values', () => {
    const r = read({
      who: [
        [],
        [
          { f: 'f.room', op: 'is', v: [] },
          { f: 'f.room', op: 'yes', v: 3 },
        ],
      ],
      rows: [[{ f: 'str.total', op: 'min', v: 1 }]],
      hide: ['2026-12-01'],
      bars: ['str.total', 4],
      day: '2026-12-01',
      // biome-ignore lint/suspicious/noThenProperty: `then` is the second sort column of a table
      then: { col: 'str.total', dir: 'up' },
    });
    expect(r.ok && r.def).toMatchObject({
      who: [[{ f: 'f.room', op: 'yes' }]],
      rows: [[{ f: 'str.total', op: 'min', v: 1 }]],
      hide: ['2026-12-01'],
      bars: ['str.total'],
      day: '2026-12-01',
      // biome-ignore lint/suspicious/noThenProperty: `then` is the second sort column of a table
      then: { col: 'str.total', dir: 'up' },
    });
    expect(read({ row: { by: 'person' }, rows: [[{ f: 'x', op: 'min', v: 1 }]] })).toMatchObject({
      def: { row: { by: 'person' } },
    });
    const person = read({ row: { by: 'person' }, rows: 'junk' });
    expect(person.ok && 'rows' in person.def).toBe(false);
  });
  it('limits', () => {
    const c = { f: 'str.total', op: 'yes' };
    const bad = [
      { who: Array(9).fill([c]) },
      { who: [Array(9).fill(c)] },
      { who: [[{ f: 'f.room', op: 'is', v: Array(501).fill('1') }]] },
      { hide: Array(501).fill('a') },
      { rows: [[{ f: 'str.total', op: 'min', v: 2e6 }]] },
      { rows: [[{ f: 'str.total', op: 'yes' }]] },
      { who: [[{ f: 'str.total', op: 'min', v: Number.NaN }]] },
      { day: 'χθες' },
    ];
    for (const b of bad) expect([b, read(b).ok]).toEqual([b, false]);
  });
  it('200 random junk definitions never throw', () => {
    let seed = 7;
    const rnd = (n: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % n;
    };
    const junk = (depth: number): unknown => {
      const atoms = [null, undefined, 1, -1, 1e9, Number.NaN, '', 'x', 'is', 'min', 'yes', true, false, '2026-12-01'];
      const k = rnd(depth > 2 ? 1 : 4);
      if (k === 0) return atoms[rnd(atoms.length)];
      if (k === 1) return Array.from({ length: rnd(4) }, () => junk(depth + 1));
      const keys = ['f', 'op', 'v', 'col', 'dir', 'by', 'k'];
      return Object.fromEntries(Array.from({ length: rnd(4) }, () => [keys[rnd(keys.length)], junk(depth + 1)]));
    };
    for (let i = 0; i < 200; i++) {
      // biome-ignore lint/suspicious/noThenProperty: `then` is the second sort column of a table
      const def = { ...base, who: junk(0), rows: junk(0), hide: junk(0), bars: junk(0), day: junk(0), then: junk(0) };
      const r = readDef(rnd(5) ? def : junk(0));
      expect(typeof r.ok).toBe('boolean');
      if (r.ok) expect(runTable(s, r.def, WHEN)).toHaveProperty('ok');
    }
  });
});
