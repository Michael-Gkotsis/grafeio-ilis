// biome-ignore-all format: dense test code, one line per check
// PD.1 (Michael Q4): seats of a service, «Χαλαρά» armed seats and «Αυστηρά» unarmed seats of an armed duty.
// Core rules only: the data (buildPosts, commands), the hard bars that stay, the last choice with a warning, the fill,
// ruleBreaks and the assign command. Only fake names.
import { describe, it, expect } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { blocksOf, buildPosts, type AppState } from '../src/shared/domain';
import { fillDay, guardUnavailable, postsOf, strictOnly, STRICT_ONLY_TXT } from '../src/shared/rules';
import { NONE_KEY } from '../src/core/duty/whoDoes';
import { LOOSE_ARMED_TXT } from '../src/core/duty/unarmed';
import { ruleBreaks } from '../src/core/duty/ruleBreaks';
import { fakeState } from './fixtures';

let seq = 0;
const D = '2026-10-14';
const ctx: Ctx = { today: D, newId: () => 'p' + ++seq };
const run = (s: AppState, cmd: Command) => apply(s, cmd, ctx).state;
const AOPLOI = [2, 4, 7, 11, 13]; // Σ.Ι. Ι3 ΑΟΠΛΟ

/** A unit with an armed service «Πύλη» of `per` seats; `extra` is added to the command. */
function base(extra: Partial<Extract<Command, { t: 'addBlock' }>> = {}, per = 2) {
  const s0 = fakeState(45);
  const people = s0.people.map((p) => ({ ...p, si: AOPLOI.includes(p.id) ? 'Ι3 ΑΟΠΛΟ' : 'Ι1', post: null as string | null }));
  let s: AppState = {
    ...s0,
    people,
    rules: { ...s0.rules, restDays: 1 },
    settings: {
      ...s0.settings,
      phase: 'spen',
      blocksSpen: s0.settings.blocksSpen.map((b) => (b.kind === 'op' ? { ...b, armed: true } : b)),
    },
  };
  s = run(s, { t: 'addBlock', phase: 'spen', name: 'Πύλη', kind: 'other', armed: true, n: 1, per, hrs: '', ...extra });
  const b = blocksOf(s.settings, 'spen').find((x) => x.name === 'Πύλη')!;
  return { s, id: b.id, ks: b.posts.map((p) => p.k) };
}
const post = (s: AppState, k: string) => postsOf(s.settings).find((x) => x.k === k)!;
const leave = (p: number) =>
  ({ id: 'l' + p, pid: p, type: 'LEAVE', kind: 'Κανονική', from: D, fromTime: '06:00', to: '2026-12-31', toTime: '06:00' }) as never;

describe('PD.1: data', () => {
  it('buildPosts: without the new fields every post is as before', () => {
    const plain = buildPosts(fakeState(45).settings.blocksSpen);
    expect(plain.some((x) => 'loose' in x)).toBe(false);
    const withUnarmed = fakeState(45).settings.blocksSpen.map((b, i) => ({
      ...b,
      posts: b.posts.map((p, j) => (b.armed && i + j === 1 ? { ...p, unarmed: true } : p)),
    }));
    const posts = buildPosts(withUnarmed);
    expect(posts.some((x) => 'loose' in x)).toBe(false);
    expect(posts.every((x) => x.only === undefined)).toBe(true);
  });
  it('addBlock / editBlock write the fields; the Post gets loose or only', () => {
    const { s, id, ks } = base({ armLoose: true, unarmedStrict: true, unarmedAt: [1] });
    const b = blocksOf(s.settings, 'spen').find((x) => x.id === id)!;
    expect(b.armLoose).toBe(true);
    expect(b.unarmedStrict).toBe(true);
    expect(b.posts.map((p) => !!p.unarmed)).toEqual([false, true]);
    expect(post(s, ks[0]).loose).toBe(true);
    expect(post(s, ks[0]).only).toBeUndefined();
    expect(post(s, ks[1]).only).toBe('unarmed');
    expect(post(s, ks[1]).loose).toBeUndefined();
    const off = run(s, { t: 'editBlock', phase: 'spen', id, name: '', hrs: {}, armLoose: null, unarmedStrict: null });
    const o = blocksOf(off.settings, 'spen').find((x) => x.id === id)!;
    expect('armLoose' in o || 'unarmedStrict' in o).toBe(false);
    // an unarmed duty (armed: false) keeps none of them
    const un = run(s, { t: 'editBlock', phase: 'spen', id, name: '', hrs: {}, armed: false });
    const u = blocksOf(un.settings, 'spen').find((x) => x.id === id)!;
    expect('armLoose' in u || 'unarmedStrict' in u).toBe(false);
  });
  it('a stale field is ignored: not armed or a cadre duty gets no loose seat; an armed Λ/Υ does', () => {
    const { s, id } = base({ armLoose: true });
    const raw = blocksOf(s.settings, 'spen').find((x) => x.id === id)!;
    expect(buildPosts([{ ...raw, armed: false }]).some((x) => x.loose)).toBe(false);
    expect(buildPosts([{ ...raw, who: 'cadre' }]).some((x) => x.loose)).toBe(false);
    expect(buildPosts([{ ...raw, kind: 'ly' }]).some((x) => x.loose)).toBe(true);
  });
  it('an old armed block with a stale «only» gets no meaning from it', () => {
    const { s, id } = base();
    const raw = blocksOf(s.settings, 'spen').find((x) => x.id === id)!;
    expect(buildPosts([{ ...raw, only: 'unarmed' }]).some((x) => x.only)).toBe(false);
  });
});

describe('PD.1: «Χαλαρά» armed seat', () => {
  it('an unarmed man is a last choice with the warning; on a strict armed seat he stays blocked', () => {
    const loose = base({ armLoose: true });
    const strict = base();
    const u = AOPLOI[0];
    expect(guardUnavailable(strict.s, D, u, strict.ks[0])).toMatch(/Σ\.Ι\./);
    expect(guardUnavailable(loose.s, D, u, loose.ks[0])).toBeNull();
    expect(strictOnly(loose.s, D, u, post(loose.s, loose.ks[0]))).toBe(LOOSE_ARMED_TXT);
    expect(LOOSE_ARMED_TXT).toBe('Χαλαρά ένοπλη: άοπλος γιατί δεν υπήρχε ένοπλος');
    // an armed man: no warning
    expect(strictOnly(loose.s, D, 1, post(loose.s, loose.ks[0]))).toBeNull();
  });
  it('every other bar stays hard: leave, «Καμία υπηρεσία», «Δεν κάνει» of the duty', () => {
    const { s, ks, id } = base({ armLoose: true });
    const u = AOPLOI[0];
    expect(guardUnavailable({ ...s, statuses: [leave(u)] }, D, u, ks[0])).toBeTruthy();
    const none = { ...s, caps: { ...s.caps, [u]: { [NONE_KEY]: 'δοκιμή' } } } as AppState;
    expect(guardUnavailable(none, D, u, ks[0])).not.toBeNull();
    expect(strictOnly(none, D, u, post(none, ks[0]))).toBeNull();
    const no = { ...s, caps: { ...s.caps, [u]: { ['b:' + id]: 'με το χέρι' } } } as unknown as AppState;
    expect(guardUnavailable(no, D, u, ks[0])).toMatch(/Δεν κάνει/);
    expect(strictOnly(no, D, u, post(no, ks[0]))).toBeNull();
  });
  it('the fill puts armed men first; an unarmed man goes in only when no armed man is free', () => {
    const { s, ks } = base({ armLoose: true });
    const g = fillDay(s, D, null, undefined, new Set(ks));
    for (const k of ks) expect(AOPLOI.includes(g.guards[D][k])).toBe(false);
    expect(g.warn.some((w) => w.includes('μπήκε άοπλος'))).toBe(false);
    // all the armed men on leave: only the unarmed are left
    const armedIds = s.people.filter((p) => !AOPLOI.includes(p.id)).map((p) => p.id);
    const r = fillDay({ ...s, statuses: armedIds.map(leave) }, D, null, undefined, new Set(ks));
    const label = (k: string) => post(s, k).label;
    for (const k of ks) {
      expect(AOPLOI.includes(r.guards[D][k])).toBe(true);
      expect(r.warn).toContain(label(k) + ': μπήκε άοπλος, κανένας ένοπλος ελεύθερος');
    }
    // a strict armed seat stays empty in the same case
    const st = base();
    const e = fillDay({ ...st.s, statuses: armedIds.map(leave) }, D, null, undefined, new Set(st.ks));
    expect(st.ks.every((k) => e.empty.includes(k))).toBe(true);
  });
  it('assign accepts him with the warning in the text; ruleBreaks does not list the seat', () => {
    const { s, ks } = base({ armLoose: true });
    const u = AOPLOI[0];
    const r = apply(s, { t: 'assign', date: D, k: ks[0], pid: u } as Command, ctx);
    expect(r.text).toContain(LOOSE_ARMED_TXT);
    expect(ruleBreaks(r.state, [D])).toEqual([]);
    // the same man put by force on a strict armed seat IS a break
    const st = base();
    const f = apply(st.s, { t: 'assign', date: D, k: st.ks[0], pid: u, force: 'δοκιμή' } as Command, ctx);
    expect(ruleBreaks(f.state, [D]).map((b) => b.pid)).toEqual([u]);
  });
});

describe('PD.1: «Αυστηρά» unarmed seat of an armed duty', () => {
  it('an armed man is the last choice with the strict warning; an unarmed man is not warned', () => {
    const { s, ks } = base({ unarmedStrict: true, unarmedAt: [1] });
    const x = post(s, ks[1]);
    expect(strictOnly(s, D, 1, x)).toBe(STRICT_ONLY_TXT);
    expect(strictOnly(s, D, AOPLOI[0], x)).toBeNull();
    expect(strictOnly(s, D, 1, post(s, ks[0]))).toBeNull();
    const g = fillDay(s, D, null, undefined, new Set(ks)).guards[D];
    expect(AOPLOI.includes(g[ks[1]])).toBe(true);
  });
});
