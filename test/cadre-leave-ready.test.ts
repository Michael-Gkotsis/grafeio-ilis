// The eight ready leave kinds of the στελέχη (ΦΕΚ proposal 15): not stored, last in the lists, own items win, the codes of
// the kinds of before do not move. Made-up names.
import { describe, expect, it } from 'vitest';
import { cadreRuleIdOf } from '../src/core/cadre/leaveRules';
import { planCode } from '../src/core/cadre/plan';
import { hkaiClassify } from '../src/core/duty/hkaiCount';
import type { UserLists } from '../src/core/model/lists';
import { emptyState, type AppState } from '../src/core/model/state';
import { readyCadreOf } from '../src/core/people/cadreAbsOwn';
import { cadreAbsKinds, cadreAbsOf } from '../src/core/people/kinds';
import { listOf } from '../src/core/people/ranks';
import { READY_CADRE_LEAVES } from '../src/core/people/readyItems';

const DAY = '2026-12-08';
const NAMES = READY_CADRE_LEAVES.map((r) => r.item.name);
const man = { id: 'c1', last: 'ΔΟΚΙΜΟΣ', first: 'Άλφα', rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', active: true, order: 0 };
const world = (lists: UserLists = {}, kind?: string): AppState => {
  const s = emptyState();
  s.settings = { ...s.settings, lists };
  s.cadreList = [man] as never;
  if (kind) s.cadreAbs = [{ id: 'a1', cid: 'c1', kind, from: DAY, to: DAY }];
  return s;
};

describe('the ready kinds', () => {
  it('are eight, come last, in the column «Ειδική άδεια», and are not in the plain list', () => {
    const all = cadreAbsKinds({});
    expect(NAMES).toHaveLength(8);
    expect(all.slice(-8).map((k) => k[1])).toEqual(NAMES);
    expect(all.slice(-8).every((k) => k[2] === 'eid')).toBe(true);
    expect(listOf({}, 'cadreAbs')).not.toContain('Άδεια γάμου');
  });

  it('never take or move the code of a kind of the unit', () => {
    const add = [
      { name: 'Θάνατος', col: 'yp' },
      { name: 'Γάμος', col: 'nos' },
    ];
    const lists: UserLists = { cadreAbs: { add } };
    const settings = world(lists).settings;
    const mine = cadreAbsKinds(lists).slice(0, -8);
    const codes = mine.map((k) => planCode(k[0], settings).code);
    expect(codes).toContain('ΘΑΝ');
    const ready = NAMES.map((n) => planCode(n, settings).code);
    expect(new Set([...codes, ...ready]).size).toBe(codes.length + ready.length);
    // with the eight hidden, the kinds of the unit have the same codes
    const hidden = world({ cadreAbs: { add, hide: NAMES } }).settings;
    expect(mine.map((k) => planCode(k[0], hidden).code)).toEqual(codes);
  });

  it('an own item of the same name wins and has no rule', () => {
    const lists: UserLists = { cadreAbs: { add: [{ name: 'Άδεια γάμου', col: 'nos' }] } };
    expect(cadreAbsOf('Άδεια γάμου', lists)?.[2]).toBe('nos');
    expect(cadreAbsKinds(lists).filter((k) => k[1] === 'Άδεια γάμου')).toHaveLength(1);
    expect(readyCadreOf(lists).has('Άδεια γάμου')).toBe(false);
    expect(cadreRuleIdOf('Άδεια γάμου', lists)).toBeUndefined();
    expect(cadreRuleIdOf('Άδεια γάμου', {})).toBe('marriage');
  });

  it('a hidden one leaves the choices; a saved record still resolves', () => {
    const lists: UserLists = { cadreAbs: { hide: ['Άδεια γάμου'] } };
    expect(cadreAbsKinds(lists).map((k) => k[1])).not.toContain('Άδεια γάμου');
    expect(cadreAbsOf('Άδεια γάμου', lists)?.[2]).toBe('eid');
    expect(cadreRuleIdOf('Άδεια γάμου', lists)).toBe('marriage');
  });

  it('a saved ready kind counts in the ΗΚΑΙ and in Δύναμη as «Ειδική άδεια»', () => {
    const who = hkaiClassify(world({}, 'Άδεια γάμου'), DAY).who.find((w) => w.kind === 'cadre');
    expect(who?.col).toBe('eid');
  });
});
