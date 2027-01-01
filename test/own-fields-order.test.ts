// The order of the own fields and their tab on the card: the reader, the commands, and a random test of many moves.
import { describe, expect, it } from 'vitest';
import type { OwnField } from '../src/core/model/ownField';
import { emptyState, type AppState } from '../src/core/model/state';
import { movedField } from '../src/core/people/ownOrder';
import { cardTab, fieldsFor, inOrder, orderKey, readOwnFields } from '../src/core/people/ownFields';
import { apply as run, type Command, type Ctx } from '../src/shared/commands';

const fld = (id: string, o: Partial<OwnField> = {}): OwnField => ({
  id,
  desk: 'main',
  name: id,
  kind: 'text',
  who: 'pc',
  vals: {},
  ...o,
});
const ids = (l: readonly OwnField[]) =>
  inOrder(l)
    .filter((f) => !f.hidden)
    .map((f) => f.id);

let n = 0;
const ctx: Ctx = { today: '2027-01-01', newId: () => 'x' + ++n };
const apply = (s: AppState, c: Command) => run(s, c, ctx);
const withFields = (...ownFields: OwnField[]): AppState => ({ ...emptyState(), ownFields });

describe('reader and order', () => {
  it('no ord = the stored order; equal keys keep the stored order; the stored list is not rearranged', () => {
    const list = [fld('a'), fld('b', { ord: 2 }), fld('c'), fld('d', { ord: -1 })];
    expect(ids(list)).toEqual(['d', 'a', 'b', 'c']);
    expect(list.map((f) => f.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(fieldsFor({ ownFields: list }, 'p').map((f) => f.id)).toEqual(['d', 'a', 'b', 'c']);
  });
  it('drops another tab word and a number that is not finite', () => {
    const raw = [
      fld('a', { ord: 3, tab: 'pers' }),
      { ...fld('b'), ord: Number.NaN, tab: 'info' },
      { ...fld('c'), ord: '1', tab: 'admin' },
    ];
    expect(readOwnFields(raw).map((f) => [f.ord, f.tab])).toEqual([
      [3, 'pers'],
      [undefined, undefined],
      [undefined, 'admin'],
    ]);
  });
  it('a reader without the new keys (an older version) still gives every field', () => {
    const OLD = ['id', 'desk', 'name', 'kind', 'as', 'items', 'off', 'grow', 'who', 'hidden', 'vals'];
    const stored = [fld('a', { ord: 5, tab: 'admin', vals: { 'p:1': 'x' } }), fld('b', { tab: 'pers' })];
    const old = stored.map((f) => Object.fromEntries(Object.entries(f).filter(([k]) => OLD.includes(k))));
    expect(readOwnFields(old).map((f) => [f.id, f.vals])).toEqual([
      ['a', { 'p:1': 'x' }],
      ['b', {}],
    ]);
  });
  it('the cadre card has no «Διοικητικά»', () => {
    expect([
      cardTab(fld('a', { tab: 'admin' }), 'p'),
      cardTab(fld('a', { tab: 'admin' }), 'c'),
      cardTab(fld('a', { tab: 'pers' }), 'c'),
      cardTab(fld('a'), 'p'),
    ]).toEqual(['admin', 'info', 'pers', 'info']);
  });
});

describe('the commands', () => {
  const draft = { desk: 'main', name: 'a', kind: 'text' as const, who: 'pc' as const };
  it('saveOwnField: the tab is set, kept when missing, removed with null; ord stays', () => {
    let s = apply(emptyState(), { t: 'saveOwnField', field: { ...draft, tab: 'admin' } }).state;
    const id = s.ownFields![0].id;
    expect(s.ownFields![0].tab).toBe('admin');
    s = { ...s, ownFields: [{ ...s.ownFields![0], ord: 7 }] };
    s = apply(s, { t: 'saveOwnField', field: { ...draft, id, name: 'b' } }).state;
    expect([s.ownFields![0].tab, s.ownFields![0].ord]).toEqual(['admin', 7]);
    s = apply(s, { t: 'saveOwnField', field: { ...draft, id, tab: null } }).state;
    expect(s.ownFields![0].tab).toBeUndefined();
    expect(s.ownFields![0].ord).toBe(7);
  });
  it('a new field goes last, with an ord only when it needs one', () => {
    const add = (s: AppState) => apply(s, { t: 'saveOwnField', field: { ...draft, name: 'new' } }).state.ownFields!;
    expect(add(withFields(fld('a'), fld('b'))).at(-1)!.ord).toBeUndefined();
    const l = add(withFields(fld('a', { ord: 10 }), fld('b')));
    expect(l.at(-1)!.ord).toBe(11);
    expect(inOrder(l).at(-1)!.name).toBe('new');
  });
  it('moveOwnField: the same desk swaps; an end changes nothing; another desk is refused; the history says it', () => {
    const s = withFields(fld('a'), fld('b'), fld('c', { desk: 'd3' }));
    const r = apply(s, { t: 'moveOwnField', id: 'b', by: -1, desk: 'main' });
    expect(ids(r.state.ownFields!)).toEqual(['b', 'a', 'c']);
    expect(r.state.ownFields!.map((f) => f.id)).toEqual(['a', 'b', 'c']);
    expect(r.text).toBe('Δικό μου πεδίο «b»: άλλαξε σειρά');
    expect(apply(s, { t: 'moveOwnField', id: 'a', by: -1, desk: 'main' }).state).toBe(s);
    expect(() => apply(s, { t: 'moveOwnField', id: 'c', by: -1, desk: 'main' })).toThrow('άλλο γραφείο');
  });
  it('past a field of another desk only the moved field changes', () => {
    const s = withFields(fld('a'), fld('o', { desk: 'd3' }), fld('b'));
    const next = apply(s, { t: 'moveOwnField', id: 'b', by: -1, desk: 'main' }).state.ownFields!;
    expect(ids(next)).toEqual(['a', 'b', 'o']);
    expect(next[0]).toBe(s.ownFields![0]);
    expect(next[1]).toBe(s.ownFields![1]);
  });
});

/** A small seeded generator (mulberry32). */
const rnd = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

describe('many random moves', () => {
  it('each move is one place, no field of another desk changes, equal keys never stop a move', () => {
    let moves = 0;
    let passed = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const r = rnd(seed);
      const pick = (k: number) => Math.floor(r() * k);
      const desks = ['main', 'd2', 'd3'].slice(0, 1 + pick(3));
      let list: OwnField[] = Array.from({ length: 2 + pick(8) }, (_, i) =>
        fld('f' + i, {
          desk: desks[pick(desks.length)],
          ...(r() < 0.5 ? { ord: pick(4) } : {}),
          ...(r() < 0.2 ? { hidden: true as const } : {}),
        }),
      );
      for (let step = 0; step < 80; step++) {
        const before = ids(list);
        if (!before.length) break;
        const id = before[pick(before.length)];
        const by = r() < 0.5 ? -1 : 1;
        const from = before.indexOf(id);
        const desk = list.find((f) => f.id === id)!.desk;
        const next = movedField(list, id, by, desk);
        const after = ids(next);
        const to = from + by;
        if (to < 0 || to >= before.length) {
          expect(next).toBe(list);
          continue;
        }
        moves++;
        for (const [i, f] of next.entries()) {
          if (list[i].desk !== desk) expect(f).toBe(list[i]);
          expect(f.id).toBe(list[i].id);
        }
        const want = [...before];
        [want[from], want[to]] = [want[to], want[from]];
        if (after.join() === want.join()) {
          list = [...next];
          continue;
        }
        // the only case that cannot be one place: equal keys of two fields of OTHER desks around the new place
        passed++;
        // bounds = the first fields of another desk around the new place, in the wanted order
        const other = (x: string) => list.find((f) => f.id === x)!.desk !== desk;
        const a = want.slice(0, to).reverse().find(other);
        const b = want.slice(to + 1).find(other);
        const key = (x: string) =>
          orderKey(
            list.find((f) => f.id === x)!,
            list.findIndex((f) => f.id === x),
          );
        expect(a && b && key(a) === key(b)).toBe(true);
        expect(by < 0 ? after.indexOf(id) < to : after.indexOf(id) > to).toBe(true);
        expect(after.filter((x) => x !== id)).toEqual(before.filter((x) => x !== id));
        list = [...next];
      }
    }
    expect(moves).toBeGreaterThan(5000);
    expect(passed).toBeLessThan(moves / 20);
  });
});
