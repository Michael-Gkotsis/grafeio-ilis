// The conditions of an «Έντυπο» on own fields (core/reports/ownConds.ts): the stored shape, what an older version reads,
// every kind of row, the random choice, a renamed choice and the words.
import { describe, expect, it } from 'vitest';
import type { ValueRule } from '../src/core/conds/valueRule';
import { itemKey } from '../src/core/people/ranks';
import { byEid } from '../src/core/reports/eids';
import { cleanOwn, eidsOf, OWN_GONE, OWN_MARK, ownOn, withEids, withOwn } from '../src/core/reports/ownConds';
import {
  candidates,
  defaultPick,
  pickForKind,
  pickRandom,
  pickText,
  type RepPick,
  type Report,
} from '../src/shared/reports';
import { D, form, run, world } from './support/of-s3a-world';

const conds = (list: [string, ValueRule][], pk: RepPick = defaultPick()): RepPick =>
  withOwn(
    pk,
    list.map(([k, rule]) => ({ k, rule })),
  );
const who = (rows: { id: unknown; pid?: unknown; cid?: string }[]) => rows.map((x) => x.cid ?? x.pid ?? x.id).sort();

describe('the stored shape', () => {
  it('no condition: the pick is stored as before', () => {
    const pk = { ...defaultPick(), eids: ['ΟΔΗΓΟΣ'] };
    expect(JSON.stringify(withOwn(pk, []))).toBe(JSON.stringify(pk));
    expect(JSON.stringify(withEids(pk, ['ΟΔΗΓΟΣ']))).toBe(JSON.stringify(pk));
    expect(JSON.stringify(cleanOwn({}, pk))).toBe(JSON.stringify(pk));
  });
  it('with a condition an older version finds nobody; the specialties wait in own.eids', () => {
    const { s, keys } = world();
    const pk = conds([[keys.yes, { op: 'yes' }]], { ...defaultPick(), eids: ['ΟΔΗΓΟΣ'] });
    expect(pk.eids).toEqual([OWN_MARK]);
    expect(pk.own?.eids).toEqual(['ΟΔΗΓΟΣ']);
    expect(eidsOf(pk)).toEqual(['ΟΔΗΓΟΣ']);
    // the filter of an older version: a person passes only with one of the stored `eids`
    const old = new Set(pk.eids!.map(itemKey));
    expect(s.people.filter((p) => !!p.eid && old.has(itemKey(p.eid)))).toEqual([]);
    // also a mark whose conditions were lost lets nobody in
    expect(byEid(s.people, { eids: [OWN_MARK] })).toEqual([]);
  });
  it('the mark taken out by an older version switches the conditions off', () => {
    const { keys } = world();
    const pk = conds([[keys.yes, { op: 'yes' }]], { ...defaultPick(), eids: ['ΟΔΗΓΟΣ'] });
    const old = { ...pk, eids: ['ΜΑΓΕΙΡΑΣ'] };
    expect(ownOn(old)).toBe(false);
    expect(eidsOf(old)).toEqual(['ΜΑΓΕΙΡΑΣ']);
  });
  it('a condition with no value yet is not kept at the save', () => {
    const { s, keys } = world();
    const pk = conds([
      [keys.num, { op: 'min' }],
      [keys.yes, { op: 'yes' }],
    ]);
    expect(cleanOwn(s, pk).own?.list.map((c) => c.k)).toEqual([keys.yes]);
    expect(cleanOwn(s, conds([[keys.num, { op: 'min' }]])).eids).toBeUndefined();
  });
});

describe('who passes', () => {
  const people = (s: ReturnType<typeof world>['s'], pk: RepPick) => who(candidates(s, { kind: 'people', pick: pk }, D));

  it('all conditions must hold', () => {
    const { s, keys } = world();
    expect(people(s, conds([[keys.num, { op: 'min', a: '1,80' }]]))).toEqual([1, 3]);
    expect(
      people(
        s,
        conds([
          [keys.num, { op: 'min', a: '1,80' }],
          [keys.one, { op: 'any', v: ['Γ'] }],
        ]),
      ),
    ).toEqual([1]);
    expect(people(s, conds([[keys.date, { op: 'next', n: 30 }]]))).toEqual([1]);
    expect(people(s, conds([[keys.date, { op: 'past' }]]))).toEqual([2]);
    expect(people(s, conds([[keys.yes, { op: 'no' }]]))).toEqual([2]);
    expect(people(s, conds([[keys.many, { op: 'all', v: ['Αγγλικά', 'Γαλλικά'] }]]))).toEqual([1]);
  });
  it('a hidden field lets nobody in and the words say it; a field for στελέχη leaves soldiers out', () => {
    const { s, keys } = world();
    const pk = conds([[keys.yes, { op: 'yes' }]]);
    const f = s.ownFields!.find((x) => 'of:' + x.id === keys.yes)!;
    const hid = run(s, { t: 'saveOwnField', field: { ...f, hidden: true } });
    expect(people(hid, pk)).toEqual([]);
    expect(pickText(form({ pick: pk }), hid)).toContain(OWN_GONE);
    expect(people(s, conds([[keys.cad, { op: 'set' }]]))).toEqual([]);
  });
  it('a renamed choice still matches', () => {
    const { s, keys } = world();
    const pk = conds([[keys.one, { op: 'any', v: ['Γ'] }]]);
    const f = s.ownFields!.find((x) => 'of:' + x.id === keys.one)!;
    const renamed = run(s, {
      t: 'saveOwnField',
      field: { ...f, items: ['Β', 'Γ κατηγορία', 'Δ'], renames: { Γ: 'Γ κατηγορία' } } as never,
    });
    expect(renamed.ownFields!.find((x) => x.id === f.id)!.items).toContain('Γ κατηγορία');
    expect(people(renamed, pk)).toEqual([1]);
    expect(pickText(form({ pick: pk }), renamed)).toContain('Δίπλωμα: Γ κατηγορία');
  });
  it('the same code for cadre, statuses, duties, weapons, moves and the random choice', () => {
    const w = world();
    const { keys } = w;
    const s = {
      ...w.s,
      statuses: [1, 2].map((pid) => ({ id: 'st' + pid, pid, type: 'LEAVE', from: D, to: D })),
    } as never as typeof w.s;
    const yes = conds([[keys.yes, { op: 'yes' }]]);
    const tall = conds([[keys.num, { op: 'min', a: '1,75' }]]);
    const rows = (r: Partial<Report>) => candidates(s, form(r), D) as never[];
    expect(rows({ kind: 'cadre', pick: tall }).map((x) => (x as { id: string }).id)).toEqual(['c1']);
    expect(who(rows({ kind: 'cadre', pick: conds([[keys.sol, { op: 'set' }]]) }))).toEqual([]);
    expect(who(rows({ kind: 'status', pick: { ...yes, cats: ['abs'] } }))).toEqual([1]);
    // the seats: soldier 1 and the cadre member c1, each judged with his own values
    expect(who(rows({ kind: 'duty', pick: tall }))).toEqual([1, 'c1']);
    expect(who(rows({ kind: 'duty', pick: yes }))).toEqual([1]);
    expect(who(rows({ kind: 'weapon', pick: { ...yes, wf: 'all' } }))).toEqual([1]);
    expect(
      who(
        candidates(s, { kind: 'blank', src: 'people', pick: tall }, D).map(
          (x) => (x as never as { bw: { x: { id: number } } }).bw.x,
        ),
      ),
    ).toEqual([1, 3]);
    const pool = candidates(s, form({ pick: { ...tall, mode: 'random', n: 5 } }), D);
    const drawn = pickRandom(pool, 5, false, () => 0.5);
    expect(who(drawn as never)).toEqual([1, 3]);
  });
});

describe('words and kinds', () => {
  it('the sentence says the conditions', () => {
    const { s, keys } = world();
    const pk = conds([[keys.one, { op: 'any', v: ['Γ', 'Δ'] }]]);
    expect(pickText(form({ pick: pk }), s)).toContain('Δίπλωμα: Γ ή Δ');
    expect(pickText(form({ kind: 'status', pick: pk }), s)).toContain('Δίπλωμα: Γ ή Δ');
    expect(pickText(form({ kind: 'cadre', pick: pk }), s)).toContain('Δίπλωμα: Γ ή Δ');
  });
  it('a change of kind keeps a condition only when its field fits the new kind', () => {
    const { s, keys } = world();
    const pk = conds([
      [keys.one, { op: 'set' }],
      [keys.sol, { op: 'set' }],
    ]);
    const to = pickForKind('people', pk, 'name', 'cadre', s.ownFields);
    expect(to.pick.own?.list.map((c) => c.k)).toEqual([keys.one]);
    expect(pickForKind('people', pk, 'name', 'duty', s.ownFields).pick.own?.list).toHaveLength(2);
    expect(
      pickForKind('people', conds([[keys.sol, { op: 'set' }]]), 'name', 'cadre', s.ownFields).pick.eids,
    ).toBeUndefined();
  });
});
