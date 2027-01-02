// A wish and a service that asks for a value of an own field «Χαλαρά»: the value goes first, then the wish. Fake names.
import { describe, expect, it } from 'vitest';
import type { Wish } from '../src/core/model/wish';
import type { AppState } from '../src/shared/domain';
import { blocksOf } from '../src/shared/domain';
import { apply, type Ctx } from '../src/shared/commands';
import { fillDay } from '../src/shared/rules';
import { fakeState } from './fixtures';

const D = '2026-10-14';
let seq = 0;
const ctx: Ctx = { today: D, newId: () => 'w' + ++seq };

/** The unarmed service «Οδηγός» of one seat; `holders` have the licence it asks for. */
function unit(holders: number[], wish: Pick<Wish, 'pid' | 'want'>) {
  const s0 = fakeState(45);
  const vals = Object.fromEntries(holders.map((id) => ['p:' + id, 'Γ']));
  const s1: AppState = {
    ...s0,
    people: s0.people.map((p) => ({ ...p, post: null })),
    ownFields: [{ id: 'f1', desk: 'main', name: 'Δίπλωμα', kind: 'list', items: ['Β', 'Γ'], who: 'p', vals }],
    wishes: [{ id: 'x', from: D, to: D, ...wish }],
  };
  const need = { list: [{ k: 'of:f1', rule: { op: 'any' as const, v: ['Γ'] } }], loose: true as const };
  const add = {
    t: 'addBlock',
    phase: 'sven',
    name: 'Οδηγός',
    kind: 'other',
    armed: false,
    n: 1,
    per: 1,
    hrs: '',
    need,
  };
  const s = apply(s1, add as Parameters<typeof apply>[1], ctx).state;
  const k = blocksOf(s.settings, 'sven').find((b) => b.name === 'Οδηγός')!.posts[0].k;
  return fillDay(s, D, null, undefined, new Set([k])).guards[D][k];
}

describe('a wish on a seat that asks for a value', () => {
  it('a man with the value and no wish against the day gets it', () => {
    expect(unit([3, 8], { pid: 3, want: 'no' })).toBe(8);
    expect(unit([3, 8], { pid: 8, want: 'no' })).toBe(3);
  });
  it('the only man with the value gets it against his wish, not a man without the value', () => {
    expect(unit([3], { pid: 3, want: 'no' })).toBe(3);
  });
  it('«Θέλει» of a man without the value does not pass the man who has it', () => {
    expect(unit([3], { pid: 20, want: 'yes' })).toBe(3);
  });
});
