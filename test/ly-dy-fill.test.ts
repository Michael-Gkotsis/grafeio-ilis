// Λ/Υ and Δ/Υ as two services: every setting of a normal service holds in the duty rules and in the fill.
import { describe, it, expect } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { blocksOf, type AppState } from '../src/shared/domain';
import { fillDay, guardUnavailable, postsOf } from '../src/shared/rules';
import { capBlock } from '../src/core/duty/whoDoes';
import { fakeState } from './fixtures';

const D = '2026-10-14';
let seq = 0;
const ctx: Ctx = { today: D, newId: () => 'f' + ++seq };
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const edit = (s: AppState, id: string, patch: object) =>
  run(s, { t: 'editBlock', phase: 'sven', id, name: '', hrs: {}, ...patch } as Command);
const post = (s: AppState, k: string) => postsOf(s.settings).find((p) => p.k === k)!;
const day = (s: AppState) => fillDay(s, D).guards[D] || {};
/** 30 men; man 1 has a «Πόστο». */
const world = (): AppState => {
  const s = fakeState(30);
  return { ...s, people: s.people.map((p) => ({ ...p, si: 'Ι1', post: p.id === 1 ? 'ΚΨΜ' : null })) };
};

describe('«Πόστο»', () => {
  it('the fill leaves a man with a «Πόστο» out, until the service asks for them too', () => {
    const only: AppState = { ...world(), people: world().people.filter((p) => p.id === 1) };
    expect(day(only).ly).toBeUndefined();
    expect(capBlock(only, D, 1, post(only, 'ly'))).toBeNull();
    const on = edit(only, 'ly1', { withPost: true });
    expect(day(on).ly).toBe(1);
    expect(day(edit(on, 'ly1', { withPost: null })).ly).toBeUndefined();
  });
});

describe('the settings of one service', () => {
  it('dates: outside them it has no seat; the other stays', () => {
    const s = edit(world(), 'ly1', { from: '2026-11-01' });
    expect(day(s).ly).toBeUndefined();
    expect(day(s).dy).toBeDefined();
  });
  it('two people: both seats are filled by two men', () => {
    const s = edit(world(), 'dy1', { per: 2 });
    const g = day(s);
    expect(g.dy).toBeDefined();
    expect(g.dy_2).toBeDefined();
    expect(g.dy).not.toBe(g.dy_2);
  });
  it('armed: a man marked unarmed is not put there; in an unarmed service he is', () => {
    const s = world();
    const man: AppState = { ...s, people: s.people.map((p) => (p.id === 3 ? { ...p, si: 'Ι3 ΑΟΠΛΟ' } : p)) };
    expect(guardUnavailable(man, D, 3, 'ly')).toBeFalsy();
    const armed = edit(man, 'ly1', { armed: true });
    expect(guardUnavailable(armed, D, 3, 'ly')).toBeTruthy();
    expect(guardUnavailable(armed, D, 3, 'dy')).toBeFalsy();
  });
  it('«Δεν κάνει» of the man cell bars one of the two only', () => {
    const s = run(world(), { t: 'setCap', pid: 4, key: 'dy1', v: 'off' } as Command);
    expect(capBlock(s, D, 4, post(s, 'dy'))).toContain('Δεν κάνει Δ/Υ');
    expect(capBlock(s, D, 4, post(s, 'ly'))).toBeNull();
  });
  it('a version keeps the settings and the code of the service', () => {
    const s = edit(world(), 'ly1', { withPost: true });
    const v = run(s, { t: 'blockVersion', phase: 'sven', id: 'ly1', from: '2026-11-01' });
    const nb = blocksOf(v.settings, 'sven').find((b) => b.of === 'ly1')!;
    expect(nb).toMatchObject({ kind: 'ly', withPost: true });
    expect(nb.posts.map((p) => p.code)).toEqual(['ΛΥ']);
  });
  it('a copy of Λ/Υ is an ordinary service, not a third Λ/Υ', () => {
    const s = run(world(), {
      t: 'addBlock',
      phase: 'sven',
      name: 'Σαν τον Λ/Υ',
      kind: 'other',
      armed: false,
      n: 1,
      hrs: '',
    });
    expect(
      blocksOf(s.settings, 'sven')
        .filter((b) => b.kind === 'ly')
        .map((b) => b.id),
    ).toEqual(['ly1', 'dy1']);
  });
});
