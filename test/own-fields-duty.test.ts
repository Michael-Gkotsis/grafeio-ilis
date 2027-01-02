// A service that asks for a value of an own field («Ζητά από τα δικά μου πεδία»), soldiers: the rule, the fills, the
// checks and the commands. Only fake names.
import { describe, it, expect } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { blocksOf, buildPosts, type AppState } from '../src/shared/domain';
import { fillDay, guardUnavailable, postsOf } from '../src/shared/rules';
import { needMiss, needProblem, needText, needWarn, readNeed, servicesAsking } from '../src/core/duty/needRule';
import { ruleBreaks } from '../src/core/duty/ruleBreaks';
import { orderFor } from '../src/core/duty/nextFor';
import { fillStep } from '../src/core/cadre/monthFill';
import type { BlockNeed } from '../src/core/model/duty';
import type { OwnField } from '../src/core/model/ownField';
import { addDays } from '../src/core/lib/dates';
import { fakeState } from './fixtures';

let seq = 0;
const D = '2026-10-14';
const ctx: Ctx = { today: D, newId: () => 'p' + ++seq };
const run = (s: AppState, cmd: Command) => apply(s, cmd, ctx).state;
type Add = Partial<Extract<Command, { t: 'addBlock' }>>;

const field = (ids: number[], extra: Partial<OwnField> = {}): OwnField => ({
  id: 'f1',
  desk: 'main',
  name: 'Δίπλωμα',
  kind: 'list',
  items: ['Β', 'Γ', 'Δ'],
  who: 'p',
  vals: Object.fromEntries(ids.map((id) => ['p:' + id, 'Γ'])),
  ...extra,
});
const NEED: BlockNeed = { list: [{ k: 'of:f1', rule: { op: 'any', v: ['Γ', 'Δ'] } }] };
const LOOSE: BlockNeed = { ...NEED, loose: true };
const HOLDERS = [3, 8];
const WARN = 'Χαλαρά: δεν έχει Δίπλωμα: Γ ή Δ';

/** A unit with the unarmed service «Οδηγός» of `per` seats; `holders` have the licence. */
function base(extra: Add = { need: NEED }, per = 2, holders = HOLDERS) {
  const s0 = { ...fakeState(45), ownFields: [field(holders)] };
  let s: AppState = {
    ...s0,
    people: s0.people.map((p) => ({ ...p, post: null })),
    rules: { ...s0.rules, restDays: 1 },
  };
  s = run(s, {
    t: 'addBlock',
    phase: 'sven',
    name: 'Οδηγός',
    kind: 'other',
    armed: false,
    n: 1,
    per,
    hrs: '',
    ...extra,
  });
  const b = blocksOf(s.settings, 'sven').find((x) => x.name === 'Οδηγός')!;
  return { s, id: b.id, ks: b.posts.map((p) => p.k) };
}
const post = (s: AppState, k: string) => postsOf(s.settings).find((x) => x.k === k)!;
const block = (s: AppState, id: string) => blocksOf(s.settings, 'sven').find((x) => x.id === id)!;
const fill = (s: AppState, ks: string[], d = D) => fillDay(s, d, null, undefined, new Set(ks));
const leave = (p: number) =>
  ({
    id: 'l' + p,
    pid: p,
    type: 'LEAVE',
    kind: 'Κανονική',
    from: D,
    fromTime: '06:00',
    to: '2026-12-31',
    toTime: '06:00',
  }) as never;

describe('need: data and rule', () => {
  it('without a need no post has the key; with one the Post carries the same object', () => {
    const plain = buildPosts(fakeState(45).settings.blocks);
    expect(plain.some((x) => 'need' in x)).toBe(false);
    const { s, id, ks } = base();
    expect(post(s, ks[0]).need).toBe(block(s, id).need);
    expect(buildPosts([{ ...block(s, id), kind: 'ly' }]).every((x) => x.need)).toBe(true);
  });
  it('readNeed never throws and an empty list is no rule', () => {
    for (const junk of [null, 1, 'x', {}, { list: [] }, { list: [null, { k: 'x' }] }])
      expect(readNeed(junk)).toBeUndefined();
    expect(readNeed({ ...LOOSE, extra: 1 })).toEqual(LOOSE);
  });
  it('the words name what is missing; all the conditions hold together', () => {
    const { s } = base();
    const two: BlockNeed = { list: [...NEED.list, { k: 'of:f2', rule: { op: 'yes' } }] };
    const st = {
      ...s,
      ownFields: [
        ...s.ownFields!,
        { id: 'f2', desk: 'main', name: 'Ναυαγοσώστης', kind: 'yes' as const, who: 'p' as const, vals: { 'p:3': '1' } },
      ],
    };
    expect(needMiss(st, two, 'p:3', D)).toBeNull();
    expect(needMiss(st, two, 'p:8', D)).toContain('Ναυαγοσώστης');
    expect(needMiss(st, two, 'p:1', D)).toContain(' και ');
  });
  it('a hidden field still counts; a field that is gone is held by nobody; an unready rule is a problem', () => {
    const { s } = base();
    const hidden = { ...s, ownFields: [field(HOLDERS, { hidden: true })] };
    expect(needMiss(hidden, NEED, 'p:3', D)).toBeNull();
    expect(needMiss(hidden, NEED, 'p:1', D)).toBe('Δίπλωμα: Γ ή Δ');
    expect(needMiss({ ownFields: [] }, NEED, 'p:3', D)).not.toBeNull();
    expect(needProblem([], NEED.list)).toContain('δεν υπάρχει πια');
    expect(needProblem(s.ownFields, [{ k: 'of:f1', rule: { op: 'any' } }])).toContain('Συμπλήρωσε');
    expect(needText(s, LOOSE)).toBe('Δίπλωμα: Γ ή Δ · χαλαρά');
  });
  it('a date is judged on the day of the duty', () => {
    const until: OwnField = {
      id: 'f1',
      desk: 'main',
      name: 'Άδεια οδήγησης',
      kind: 'date',
      who: 'p',
      vals: { 'p:3': addDays(D, 2) },
    };
    const need: BlockNeed = { list: [{ k: 'of:f1', rule: { op: 'after', a: addDays(D, 1) } }] };
    const s = { ownFields: [until] };
    expect(needMiss(s, need, 'p:3', D)).toBeNull();
    const next: BlockNeed = { list: [{ k: 'of:f1', rule: { op: 'next', n: 1 } }] };
    expect(needMiss(s, next, 'p:3', D)).not.toBeNull();
    expect(needMiss(s, next, 'p:3', addDays(D, 1))).toBeNull();
  });
});

describe('need: «Αυστηρά»', () => {
  it('only a holder goes in; with too few the seat stays empty and the warning says why', () => {
    const one = base({ need: NEED }, 2, [3]);
    const r = fill(one.s, one.ks);
    expect(one.ks.map((k) => r.guards[D][k]).filter(Boolean)).toEqual([3]);
    const label = post(one.s, one.ks[1]).label;
    expect(r.warn.join('\n')).toContain(label);
    const none = base({ need: NEED }, 2, []);
    const e = fill(none.s, none.ks);
    expect(e.warn).toContain(post(none.s, none.ks[0]).label + ': κενή· κανένας ελεύθερος με Δίπλωμα: Γ ή Δ');
  });
  it('it is a hard bar: also with «κάνει» by hand; by hand with a reason it enters and it is a break', () => {
    const { s, ks } = base();
    expect(guardUnavailable(s, D, 1, ks[0])).toBe('Ζητά Δίπλωμα: Γ ή Δ');
    expect(guardUnavailable(s, D, 3, ks[0])).toBeNull();
    expect(orderFor(s, D, ks[0]).filter((p) => !HOLDERS.includes(p))).toEqual([]);
    expect(() => apply(s, { t: 'assign', date: D, k: ks[0], pid: 1 } as Command, ctx)).toThrow();
    const f = run(s, { t: 'assign', date: D, k: ks[0], pid: 1, force: 'δοκιμή' } as Command);
    expect(f.guards[D][ks[0]]).toBe(1);
    expect(ruleBreaks(f, [D]).map((b) => b.pid)).toEqual([1]);
  });
  it('a man who loses the value shows as a break', () => {
    const { s, ks } = base();
    const g = fill(s, ks);
    const filled = { ...s, guards: { ...s.guards, [D]: g.guards[D] } };
    expect(ruleBreaks(filled, [D])).toEqual([]);
    const lost = { ...filled, ownFields: [field([3])] };
    expect(ruleBreaks(lost, [D]).map((b) => b.pid)).toEqual([8]);
  });
  it('a man of an office below (no values here) never goes in by himself', () => {
    const { s, ks } = base({ need: NEED }, 1, [1_000_003]);
    const pooled = { ...s, people: [...s.people, { ...s.people[2], id: 2_000_005 }] };
    expect(guardUnavailable(pooled, D, 2_000_005, ks[0])).toBe('Ζητά Δίπλωμα: Γ ή Δ');
  });
  it('the seats that ask are filled first, so the holders are not used in other seats', () => {
    const { s, ks } = base();
    const all = s.people.map((p) => p.id);
    const away = all.filter((id) => ![...HOLDERS, 11, 12].includes(id));
    const short = { ...s, statuses: away.map(leave) };
    const r = fillDay(short, D);
    expect(ks.map((k) => r.guards[D][k]).sort()).toEqual(HOLDERS);
  });
  it('a month with few holders: every seat of the service holds a holder or is empty', () => {
    const { s, ks } = base({ need: NEED }, 2, [3, 8, 12]);
    const days = Array.from({ length: 14 }, (_, i) => addDays(D, i));
    let st = s;
    for (const d of days) st = fillStep(st, d).state;
    for (const d of days)
      for (const k of ks) {
        const p = st.guards[d]?.[k];
        if (p) expect([3, 8, 12]).toContain(p);
      }
    expect(ruleBreaks(st, days).filter((b) => b.why.startsWith('Ζητά'))).toEqual([]);
  });
});

describe('need: «Χαλαρά»', () => {
  it('holders first; others only when no holder is free, with the warning', () => {
    const { s, ks } = base({ need: LOOSE });
    const r = fill(s, ks);
    expect(ks.map((k) => r.guards[D][k]).sort()).toEqual(HOLDERS);
    const short = fill({ ...s, statuses: [3].map(leave) }, ks);
    expect(ks.every((k) => short.guards[D][k])).toBe(true);
    expect(short.warn.join('\n')).toContain(WARN);
    expect(guardUnavailable(s, D, 1, ks[0])).toBeNull();
    expect(needWarn(s, D, 1, post(s, ks[0]))).toBe(WARN);
    expect(needWarn(s, D, 3, post(s, ks[0]))).toBeNull();
    expect(orderFor(s, D, ks[0]).slice(0, 2).sort()).toEqual(HOLDERS);
  });
  it('no seat stays empty that is filled without the need; assign says the warning; not a break', () => {
    const { s, ks } = base({ need: LOOSE }, 2, []);
    const r = fill(s, ks);
    expect(ks.every((k) => r.guards[D][k])).toBe(true);
    const a = apply(s, { t: 'assign', date: D, k: ks[0], pid: 1 } as Command, ctx);
    expect(a.text).toContain(WARN);
    expect(ruleBreaks(a.state, [D])).toEqual([]);
  });
});

describe('need: «Ίδια άτομα», permanent', () => {
  it('a team man without the value leaves the team (strict), stays with the warning (loose)', () => {
    for (const loose of [false, true]) {
      const made = base({ need: loose ? LOOSE : NEED }, 2);
      const { id, ks } = made;
      const s = run(made.s, { t: 'editBlock', phase: 'sven', id, name: '', hrs: {}, stay: { days: 5, from: D } });
      const g1 = fill(s, ks);
      const day2 = addDays(D, 1);
      const team = ks.map((k) => g1.guards[D][k]);
      expect(team.slice().sort()).toEqual(HOLDERS);
      const lost = { ...s, guards: g1.guards, ownFields: [field([3])] };
      const g2 = fill(lost, ks, day2);
      const now = ks.map((k) => g2.guards[day2]?.[k]).filter(Boolean);
      expect(now.includes(8)).toBe(loose);
      if (loose) expect(g2.warn.join('\n')).toContain(WARN);
      expect(block(s, id).stay?.days).toBe(5);
    }
  });
});

describe('need: commands, versions and hiding', () => {
  it('editBlock sets and removes it; an unready rule is refused; other edits keep it', () => {
    const { s, id } = base({});
    const edit = (st: AppState, x: Record<string, unknown>) =>
      run(st, { t: 'editBlock', phase: 'sven', id, name: '', hrs: {}, ...x } as Command);
    expect(() => edit(s, { need: { list: [{ k: 'of:f1', rule: { op: 'any' } }] } })).toThrow(/Συμπλήρωσε/);
    const on = edit(s, { need: LOOSE });
    expect(block(on, id).need).toEqual(LOOSE);
    expect(block(edit(on, {}), id).need).toEqual(LOOSE);
    expect('need' in block(edit(on, { need: null }), id)).toBe(false);
  });
  it('a copy of a set and «Νέα έκδοση από…» keep it; a hidden field is named with its services', () => {
    const { s, id } = base();
    const phase = run(s, { t: 'addPhase', name: 'ΑΣΚΗΣΗ', from: 'sven' } as Command);
    const own = phase.settings.phases![0];
    expect(own.blocks.find((b) => b.name === 'Οδηγός')!.need).toEqual(NEED);
    const ver = run(s, { t: 'blockVersion', phase: 'sven', id, from: addDays(D, 3) } as Command);
    expect(
      blocksOf(ver.settings, 'sven')
        .filter((b) => b.name === 'Οδηγός')
        .every((b) => b.need),
    ).toBe(true);
    expect(servicesAsking(s, 'f1')).toEqual(['Οδηγός']);
    expect(servicesAsking(s, 'f2')).toEqual([]);
  });
});
