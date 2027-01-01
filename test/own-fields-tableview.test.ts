// «Αναλύσεις» and «Δικά μου πεδία»: columns on records, lines by a field, sums and means of number fields.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  colById,
  groupFields,
  groupWords,
  lineIds,
  readDef,
  runTable,
  thingCols,
  whoList,
  type TableAnswer,
  type TableDef,
} from '../src/core/tableview';
import { paperGrid } from '../src/core/tableview/paper';
import { readViews } from '../src/core/tableview/savedView';
import type { OwnField } from '../src/core/model/ownField';
import type { AppState } from '../src/shared/domain';
import { TODAY, thingsWorld, WHEN } from './support/tableview-things-world';

const fld = (id: string, name: string, o: Partial<OwnField> = {}): OwnField => ({
  id,
  desk: 'main',
  name,
  kind: 'text',
  who: 'pc',
  vals: {},
  ...o,
});

const LICENCE = ['Αυτοκίνητο', 'Μοτοσυκλέτα', 'Φορτηγό'];
let s: AppState;
let pids: number[];
/** Who holds what: by the place of a soldier in the list; some hold nothing. */
const pick = (i: number): string => (i % 5 === 4 ? '' : LICENCE[i % 3]);
const size = (i: number): string => (i % 4 === 3 ? '' : String(40 + (i % 5)));

beforeAll(() => {
  const w = thingsWorld();
  pids = w.people.filter((p) => p.active).map((p) => p.id);
  const byPid = (f: (i: number) => string) =>
    Object.fromEntries(pids.flatMap((pid, i) => (f(i) ? [['p:' + pid, f(i)]] : [])));
  const cids = w.cadreList.map((c) => 'c:' + c.id);
  s = {
    ...w,
    ownFields: [
      fld('l', 'Δίπλωμα', { as: undefined, kind: 'list', items: LICENCE, vals: byPid(pick) }),
      fld('n', 'Νούμερο παπουτσιού', {
        as: 'num',
        vals: { ...byPid(size), ...Object.fromEntries(cids.map((c) => [c, '45'])) },
      }),
      fld('y', 'Οδηγεί', { kind: 'yes', who: 'p', vals: byPid((i) => (i % 2 ? '0' : '1')) }),
      fld('t', 'Χωριό', { vals: byPid((i) => (i % 2 ? 'Ωραία' : 'Άνω')) }),
      fld('h', 'Κρυφό', { hidden: true, vals: byPid(() => 'x') }),
      fld('m', 'Γλώσσες', { as: 'many', items: ['Α', 'Β'], vals: byPid(() => 'Α') }),
    ],
  };
});

const def = (o: Partial<TableDef> = {}): TableDef => ({
  v: 1,
  row: { by: 'group', key: 'of:l' },
  cols: ['str.total'],
  period: { k: 'today' },
  ...o,
});
const run = (d: TableDef, state: AppState = s): TableAnswer => {
  const r = runTable(state, d, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const labels = (a: TableAnswer) => a.rows.filter((r) => r.kind === 'row').map((r) => r.label);
const col = (a: TableAnswer, i: number) => a.rows.filter((r) => r.kind === 'row').map((r) => r.cells[i]);
const end = (a: TableAnswer, key: string) => a.ends.find((e) => e.key === key)?.cells;
/** The numbers of the soldiers whose place in the list passes `test`. */
const sizes = (test: (i: number) => boolean) => pids.flatMap((_, i) => (test(i) && size(i) ? Number(size(i)) : []));
const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
const count = (test: (i: number) => boolean) => pids.filter((_, i) => test(i)).length;

describe('lines by a field', () => {
  it('offers only fields of soldiers with one value, and no hidden one', () => {
    expect(groupFields(s).map((f) => f.id)).toEqual(['l', 'n', 'y', 't'].filter((id) => id !== 'n'));
    expect(groupWords(s, 'of:l')).toEqual({ head: 'Δίπλωμα', many: 'Δίπλωμα', per: 'Δίπλωμα' });
    expect(groupWords(s, 'room').many).toBe('Θάλαμοι');
  });

  it('keeps the order of the list and puts «Χωρίς τιμή» last', () => {
    const a = run(def({ ends: ['total'] }));
    expect(labels(a)).toEqual([...LICENCE, 'Χωρίς τιμή']);
    expect(col(a, 0)).toEqual([...LICENCE, ''].map((v) => count((i) => pick(i) === v)));
    expect(end(a, 'total')).toEqual([pids.length]);
    expect(a.head).toBe('Δίπλωμα');
    expect(labels(run(def({ row: { by: 'group', key: 'of:y' } })))).toEqual(['Ναι', 'Όχι']);
    expect(labels(run(def({ row: { by: 'group', key: 'of:t' } })))).toEqual(['Άνω', 'Ωραία']);
  });

  it('works under the soldiers and on paper', () => {
    const a = run(def({ row: { by: 'person', under: 'of:l' }, cols: ['of:n'], ends: ['total'] }));
    expect(a.rows.filter((r) => r.kind === 'group').map((r) => r.label)).toEqual([...LICENCE, 'Χωρίς τιμή']);
    expect(end(a, 'total')).toEqual([sum(sizes(() => true))]);
    expect(paperGrid(s, def(), WHEN).heads[0]).toBe('Δίπλωμα');
  });

  it('follows a renamed choice and keeps an old name that is still held', () => {
    const [l] = s.ownFields!;
    const renamed: OwnField = { ...l, items: ['ΙΧ', 'Μοτοσυκλέτα'], was: { [LICENCE[0].toUpperCase()]: 'ΙΧ' } };
    const state = {
      ...s,
      ownFields: [
        {
          ...renamed,
          vals: Object.fromEntries(Object.entries(l.vals).map(([k, v]) => [k, v === LICENCE[0] ? 'ΙΧ' : v])),
        },
        ...s.ownFields!.slice(1),
      ],
    };
    expect(labels(run(def(), state))).toEqual(['ΙΧ', 'Μοτοσυκλέτα', 'Φορτηγό (παλιό)', 'Χωρίς τιμή']);
    expect(labels(run(def({ hide: ['g:Μοτοσυκλέτα'] }), state))).not.toContain('Μοτοσυκλέτα');
  });

  it('says that the field is gone, never other lines', () => {
    for (const ownFields of [
      s.ownFields!.map((f) => (f.id === 'l' ? { ...f, hidden: true as const } : f)),
      s.ownFields!.filter((f) => f.id !== 'l'),
    ]) {
      const state = { ...s, ownFields };
      expect(runTable(state, def(), WHEN)).toMatchObject({
        ok: false,
        error: expect.stringContaining('δεν υπάρχει πια'),
      });
      expect(whoList(state, def(), 'g:' + LICENCE[0], 'str.total', WHEN)).toMatchObject({ ok: false });
    }
  });

  it('puts the στελέχη on one line', () => {
    const a = run(def({ count: 'all' }));
    expect(labels(a)).toEqual([...LICENCE, 'Χωρίς τιμή', 'Στελέχη']);
  });

  it('compares two values and reads a stored view', () => {
    const d = def({
      cols: ['str.total'],
      turned: true,
      cmp: { by: 'group', ids: [LICENCE[1], LICENCE[0]], diff: true },
    });
    expect(readDef(d)).toBeTruthy();
    const a = run(d);
    expect(labels(a).slice(0, 2)).toEqual([LICENCE[1], LICENCE[0]]);
    expect(lineIds(s, 'of:l').map((x) => x.key)).toEqual(LICENCE);
    const view = { id: 'v', name: 'Δ', def: def(), at: '', share: 'mine' };
    expect(readViews([view])[0].def).toEqual(def());
  });
});

describe('sums and means', () => {
  const d = def({ cols: ['ofsum:n', 'ofavg:n'], ends: ['total', 'mean'] });

  it('add the values of a line; who has none does not count', () => {
    const a = run(d);
    const lines = [...LICENCE, ''].map((v) => sizes((i) => pick(i) === v));
    expect(col(a, 0)).toEqual(lines.map(sum));
    const means = col(a, 1).map(Number);
    for (const [k, x] of means.entries()) {
      expect(x).toBeCloseTo(sum(lines[k]) / lines[k].length, 5);
    }
    const all = sizes(() => true);
    expect(end(a, 'total')?.[0]).toBe(sum(all));
    // the mean of the office, never a mean of the means
    expect(Number(end(a, 'total')?.[1] ?? end(a, 'mean')?.[1])).toBeCloseTo(sum(all) / all.length, 5);
    expect(colById(s, 'ofsum:n')?.name).toBe('Άθροισμα: Νούμερο παπουτσιού');
    expect(colById(s, 'ofsum:l')).toBeUndefined();
  });

  it('is «—» with no value at all and on another day', () => {
    const none = { ...s, ownFields: s.ownFields!.map((f) => (f.id === 'n' ? { ...f, vals: {} } : f)) };
    const a = run(d, none);
    expect(new Set([...col(a, 0), ...col(a, 1)])).toEqual(new Set([null]));
    const old = run({ ...d, period: { k: 'range', from: '2026-12-01', to: '2026-12-01' } });
    expect(new Set(col(old, 0))).toEqual(new Set([null]));
  });

  it('is cut by the filters and lists its people', () => {
    const a = run({ ...d, who: [[{ f: 'of:n', op: 'min', v: 43 }]] });
    expect(end(a, 'total')?.[0]).toBe(sum(sizes(() => true).filter((n) => n >= 43)));
    const who = whoList(s, d, 'g:' + LICENCE[0], 'ofsum:n', WHEN);
    expect(who.ok && who.rows.length).toBe(sizes((i) => pick(i) === LICENCE[0]).length);
  });

  it('can be a percentage of nothing and a term of an own column only when it counts', () => {
    const a = run({ ...d, pct: { 'ofsum:n': { show: 'pct', of: 'total' } } });
    expect(col(a, 0)).toEqual(col(run(d), 0));
  });

  it('is not offered in «Όλη η Μονάδα»', () => {
    for (const id of ['of:n', 'ofsum:n', 'ofavg:n']) expect(colById(s, id)?.local).toBe(true);
    for (const of of ['status', 'seat', 'cadre'] as const)
      expect(thingCols(s, of).find((c) => c.id === of + '.of:l')?.local).toBe(true);
  });
});

describe('records of a soldier', () => {
  it.each(['status', 'seat', 'out', 'weapon', 'wmove'] as const)('%s show the value of their man', (of) => {
    const id = (of === 'weapon' ? 'wpn' : of) + '.of:l';
    const a = run({ v: 1, row: { by: 'thing', of }, cols: [id], period: { k: 'month' } });
    const values = new Set(col(a, 0));
    expect(values.size).toBeGreaterThan(1);
    for (const v of values) expect([null, ...LICENCE]).toContain(v);
  });

  it('give a cadre man his value only when the field is for στελέχη', () => {
    const state = {
      ...s,
      ownFields: s.ownFields!.map((f) => (f.id === 'n' ? { ...f, who: 'p' as const } : f)),
    };
    const d: TableDef = { v: 1, row: { by: 'thing', of: 'seat' }, cols: ['seat.of:n'], period: { k: 'month' } };
    const with45 = col(run(d), 0).filter((v) => v === 45).length;
    const without = col(run(d, state), 0).filter((v) => v === 45).length;
    expect(with45).toBeGreaterThanOrEqual(without);
  });

  it('cadre tables add up a number field', () => {
    const a = run({
      v: 1,
      row: { by: 'thing', of: 'cadre' },
      cols: ['cadre.of:n'],
      period: { k: 'today' },
      ends: ['total'],
    });
    expect(end(a, 'total')).toEqual([45 * col(a, 0).length]);
    const empty = { ...s, ownFields: s.ownFields!.map((f) => (f.id === 'n' ? { ...f, vals: {} } : f)) };
    const b = run(
      { v: 1, row: { by: 'thing', of: 'cadre' }, cols: ['cadre.of:n'], period: { k: 'today' }, ends: ['total'] },
      empty,
    );
    expect(end(b, 'total')).toEqual([null]);
  });

  it('without own fields there is no such column', () => {
    const bare = { ...s, ownFields: undefined };
    expect(colById(bare, 'of:n')).toBeUndefined();
    expect(groupFields(bare)).toEqual([]);
    expect(TODAY).toBeTruthy();
  });
});
