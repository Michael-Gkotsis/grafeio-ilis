// «Λ/Υ – Δ/Υ» column and the switch «Καμία υπηρεσία» (Michael 6/12): capBlock, the Σ.Ι. default, undo, the caps Excel
import { describe, it, expect } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { capBlock, capCell, capCols, fillDay, postsOf } from '../src/shared/rules';
import { capExtras, planCaps } from '../src/core/excel-in/capsIn';
import { noDutySet } from '../src/core/duty/whoDoes';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

let seq = 0;
const ctx: Ctx = { today: '2026-10-12', newId: () => 'id' + ++seq };
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const D = '2026-10-13';
const withSi = (s: AppState, pid: number, si: string): AppState => ({
  ...s,
  people: s.people.map((p) => (p.id === pid ? { ...p, si } : p)),
});
// Ι4 with «Όχι» in every duty column (the user's table), so the computed default of Λ/Υ – Δ/Υ is «Όχι» too
const i4Nowhere = (s: AppState): AppState => {
  const cells = Object.fromEntries(
    [...s.settings.blocks, ...(s.settings.blocksSpen || [])].filter((b) => b.kind !== 'ly').map((b) => [b.id, false]),
  );
  const lists = s.settings.lists || {};
  const si = { ...(lists.si || {}), cells: { ...(lists.si?.cells || {}), Ι4: cells } };
  return withSi({ ...s, settings: { ...s.settings, lists: { ...lists, si } } }, 2, 'Ι4');
};
const lyPosts = (s: AppState) => postsOf(s.settings).filter((x) => x.kind === 'ly');
const lyEverywhere = (s: AppState) => [
  ...lyPosts(s),
  ...postsOf({ ...s.settings, phase: 'spen' }).filter((x) => x.kind === 'ly'),
];

describe('Λ/Υ – Δ/Υ στο «Ποιος κάνει τι»', () => {
  it('υπάρχει στήλη «ly» και η προεπιλογή: Ι4 (Όχι παντού) δεν μπαίνει, οι άλλοι ναι', () => {
    let s = fakeState(12);
    const ly = capCols(s.settings).find((c) => c.key === 'ly')!;
    expect(ly).toBeTruthy();
    const post = lyEverywhere(s)[0];
    expect(post).toBeTruthy();
    expect(capBlock(s, D, 2, post)).toBeNull();
    s = i4Nowhere(s);
    expect(capBlock(s, D, 2, post)).toContain('Δεν κάνει Λ/Υ – Δ/Υ');
    expect(capCell(s, s.people[1], ly)).toMatchObject({ on: false });
    // the unarmed Ι3 ΑΟΠΛΟ still does some duties: he does Λ/Υ
    s = withSi(s, 3, 'Ι3 ΑΟΠΛΟ');
    expect(capBlock(s, D, 3, post)).toBeNull();
    // plain Ι4 with the table as it came: he does the unarmed duties, so he does Λ/Υ too
    expect(capBlock(withSi(fakeState(12), 4, 'Ι4'), D, 4, post)).toBeNull();
  });
  it('το κελί του λοχία: «δεν κάνει», «κάνει» παρά την προεπιλογή, και πίσω', () => {
    let s = fakeState(12);
    const post = lyEverywhere(s)[0];
    s = run(s, { t: 'setCap', pid: 3, key: 'ly', v: 'off' } as Command);
    expect(capBlock(s, D, 3, post)).toContain('Δεν κάνει Λ/Υ – Δ/Υ');
    s = run(s, { t: 'setCap', pid: 3, key: 'ly', v: 'clear' } as Command);
    expect(capBlock(s, D, 3, post)).toBeNull();
    s = run(i4Nowhere(s), { t: 'setCap', pid: 2, key: 'ly', v: 'on' } as Command);
    expect(capBlock(s, D, 2, post)).toBeNull();
  });
  it('ο κάτοχος πόστου δεν μπλοκάρεται (μπαίνει με το χέρι, όπως πριν)', () => {
    const s = fakeState(12);
    expect(s.people[5].post).toBeTruthy();
    expect(capBlock(s, D, 6, lyEverywhere(s)[0])).toBeNull();
  });
  it('η συμπλήρωση δεν δίνει Λ/Υ σε Ι4 ούτε σε «Καμία υπηρεσία»', () => {
    let s = i4Nowhere(fakeState(30));
    s = run(s, { t: 'setCap', pid: 3, key: 'none', v: 'off' } as Command);
    let lyGiven = 0;
    for (let i = 0; i < 12; i++) {
      const d = '2026-10-' + String(13 + i);
      const r = fillDay(s, d);
      s = { ...s, guards: r.guards };
      const day = r.guards[d] || {};
      for (const post of lyEverywhere(s)) expect([2, 3]).not.toContain(day[post.k]);
      expect(Object.values(day)).not.toContain(3);
      lyGiven += lyEverywhere(s).filter((post) => day[post.k] != null).length;
    }
    expect(lyGiven).toBeGreaterThan(0); // the fill does use Λ/Υ for the others
  });
});

describe('«Καμία υπηρεσία»', () => {
  it('ένα command = ένα undo, μπλοκάρει κάθε υπηρεσία και αφήνει τις στήλες όπως ήταν', () => {
    const s0 = fakeState(12);
    const r = apply(s0, { t: 'setCap', pid: 2, key: 'none', v: 'off' } as Command, ctx);
    expect(noDutySet(r.state, 2)).toBe(true);
    for (const p of [...postsOf(r.state.settings), ...lyEverywhere(r.state)])
      expect(capBlock(r.state, D, 2, p)).toContain('Καμία υπηρεσία');
    const off = run(r.state, { t: 'setCap', pid: 2, key: 'none', v: 'clear' } as Command);
    expect(noDutySet(off, 2)).toBe(false);
    expect(off.caps[2]).toBeUndefined();
    expect(capBlock(off, D, 2, postsOf(off.settings)[0])).toBeNull();
  });
});

describe('Excel «Δυνατότητα υπηρεσιών»', () => {
  it('δεν παίρνει νέα στήλη και η ανάγνωση δεν πειράζει τις απαντήσεις ly / none', () => {
    const s = fakeState(5);
    expect(capExtras(s.settings).map((x) => x.key)).not.toContain('ly');
    expect(capExtras(s.settings).map((x) => x.key)).not.toContain('none');
    const caps = { 2: { ly: 'Από τον λοχία', none: 'Από τον λοχία' } } as AppState['caps'];
    const st = { ...s, caps };
    const plan = planCaps({ rows: [], name: 'x' } as never, { cols: {} } as never, st);
    expect(plan.changes.filter((c) => (c.kind as string) === 'ly' || (c.kind as string) === 'none')).toEqual([]);
  });
});
