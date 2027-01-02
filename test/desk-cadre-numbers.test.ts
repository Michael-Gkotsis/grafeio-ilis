// With desks, a seat of a cadre member shows the same man on every desk.
// Why: the number was «lowest - 1» on each desk, and a desk that does not own the cadre list kept the seat but not the
// member's new number, so the next member numbered elsewhere took that seat.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { idBlockOf, maskChange } from '../src/core/org';
import { cadreOf, PROV } from '../src/core/duty/indexes';
import { postsOn } from '../src/core/duty/posts';
import type { AppState } from '../src/core/model/state';
import { act } from './support/desk-random';
import { makeWorld, settle, type Pc } from './support/desk-sync-world';

let n = 0;
const day = '2026-12-20';
const ctx = (pc: Pc) => ({ today: '2026-12-16', newId: () => 'z' + ++n, idBlock: idBlockOf(pc.org) });
/** One command as `runCmd` runs it: the parts of other desks are put back before the save. */
const cmd = (pc: Pc, c: unknown): void =>
  act(pc, (s) => {
    const m = maskChange(pc.org, s, apply(s, c as Command, ctx(pc)).state);
    if (!m.ok) throw new Error(m.error);
    return m.state;
  });
const add = (pc: Pc, last: string, monthMax = 0) =>
  cmd(pc, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last, first: 'ΑΛΦΑΣ', monthMax } });
const member = (s: AppState, last: string) => s.cadreList.find((c) => c.last === last)!;

describe('cadre seat numbers of desks', () => {
  it('the duty desk seats a man, the people desk numbers another: each seat keeps its man everywhere', async () => {
    const w = await makeWorld();
    add(w.d2, 'ΠΡΩΤΟΣ');
    await settle(w);
    const s = w.d3.store.state;
    const k = postsOn(s.settings, day)[0].k;
    const first = member(s, 'ΠΡΩΤΟΣ');
    const pid = first.pid ?? PROV - s.cadreList.indexOf(first);
    cmd(w.d3, { t: 'assign', date: day, k, pid, cid: first.id, force: 'δοκιμή' });
    add(w.d2, 'ΔΕΥΤΕΡΟΣ', 5);
    await settle(w);
    await settle(w);
    for (const pc of w.all) {
      const now = pc.store.state;
      expect(cadreOf(now, now.guards[day][k])?.last).toBe('ΠΡΩΤΟΣ');
      expect(member(now, 'ΔΕΥΤΕΡΟΣ').pid).not.toBe(now.guards[day][k]);
    }
  });

  it('a number that the screen made (month fill) moves into the block of the desk, with its seats', async () => {
    const w = await makeWorld();
    const s = w.d2.store.state;
    const man = { id: 'x1', rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΤΡΙΤΟΣ', first: 'ΒΗΤΑ', active: true };
    const state = { ...s, guards: {}, cadreList: [man] };
    const k = postsOn(s.settings, day)[0].k;
    const fill = {
      t: 'fillMonth',
      days: [{ date: day, seats: { [k]: -1 } }],
      cadreList: [{ ...man, pid: -1 }],
    } as Command;
    const r = apply(state, fill, ctx(w.d2));
    expect(r.state.cadreList[0].pid).toBe(-100_001);
    expect(r.state.guards[day][k]).toBe(-100_001);
  });

  it('an office with no desks numbers only who needs it, as before', async () => {
    const w = await makeWorld();
    const s = { ...w.main.store.state, cadreList: [] };
    const plain = { today: '2026-12-16', newId: () => 'q' + ++n };
    const save = (monthMax: number) => ({
      t: 'saveCadre' as const,
      cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'Α', first: 'Β', monthMax },
    });
    const one = apply(s, save(0) as Command, plain).state;
    expect(one.cadreList[0].pid).toBeUndefined();
    const low = Math.min(0, ...(s.gone ?? []).map((p) => p.id));
    expect(apply(one, save(2) as Command, plain).state.cadreList[1].pid).toBe(low - 1);
  });
});
