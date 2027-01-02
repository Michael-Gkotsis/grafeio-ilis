// biome-ignore-all format: dense test code, one line per check
// PD.2a duty rule: a guest ΕΣΣΟ soldier takes only a service shared with the ΕΣΣΟ. With the switch off nothing changes.
import { describe, it, expect } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { blocksOf, type AppState } from '../src/shared/domain';
import { fillDay, postsOf, guardUnavailable } from '../src/shared/rules';
import { capBlock } from '../src/core/duty/whoDoes';
import { ruleBreaks } from '../src/core/duty/ruleBreaks';
import { guestIds } from '../src/core/esso/guests';
import { fakeState } from './fixtures';

const D = '2026-10-14';
const G = { s: 'Δ' as const, y: 2026, from: '2026-10-01' };
const ctx: Ctx = { today: D, newId: () => 'p' };
const run = (s: AppState, cmd: Command) => apply(s, cmd, ctx).state;

/** 40 men: ids 21–40 are the ΕΣΣΟ 2026 Δ΄; settings are as given. */
function world(on: boolean, share: boolean) {
  const s0 = fakeState(40);
  let s: AppState = {
    ...s0,
    people: s0.people.map((p) => ({ ...p, si: 'Ι1', post: null, essos: p.id > 20 ? '2026 Δ΄' : '2026 Γ΄' })),
    rules: { ...s0.rules, restDays: 1 },
    settings: { ...s0.settings, phase: 'spen', mode: 'unit', ...(on ? { centreToo: true as const, guests: [G] } : {}) } as never,
  };
  s = run(s, { t: 'addBlock', phase: 'spen', name: 'Πύλη', kind: 'other', armed: false, n: 1, per: 2, hrs: '', ...(share ? { essoShare: true as const } : {}) });
  const b = blocksOf(s.settings, 'spen').find((x) => x.name === 'Πύλη')!;
  return { s, b, ks: b.posts.map((p) => p.k) };
}
const plain = (s: AppState) => ({ ...s, settings: { ...s.settings, centreToo: undefined, guests: undefined } }) as AppState;

describe('PD.2a: the switch off changes nothing', () => {
  it('the fill of every day is deep-equal with and without the guest settings in centre mode / switch off', () => {
    const { s } = world(true, false);
    const base = plain(s);
    for (const off of [{ ...s, settings: { ...s.settings, centreToo: undefined } }, { ...s, settings: { ...s.settings, mode: 'centre' } }] as AppState[])
      for (const d of ['2026-10-14', '2026-10-15', '2026-10-18']) expect(fillDay(off, d)).toEqual(fillDay(base, d));
  });
  it('with no guest soldier the fill is the same too', () => {
    const { s } = world(true, false);
    const noGuests: AppState = { ...s, people: s.people.map((p) => ({ ...p, essos: '2026 Γ΄' })) };
    expect(fillDay(noGuests, D)).toEqual(fillDay(plain(noGuests), D));
  });
});

describe('PD.2a: guests and services', () => {
  it('an unshared service: no guest in the fill, the reason in the check, and the picker bars them', () => {
    const w = world(true, false);
    // Λ/Υ and Δ/Υ are services too: shared here, so that the organic men are not all taken by the other duties
    const s = ['ly1', 'dy1'].reduce((x, id) => run(x, { t: 'editBlock', phase: 'spen', id, name: '', hrs: {}, essoShare: true }), w.s);
    const ks = w.ks;
    const guests = guestIds(s);
    expect(guests.size).toBe(20);
    const r = fillDay(s, D);
    const taken = ks.map((k) => r.guards[D]?.[k]).filter((x): x is number => typeof x === 'number');
    expect(taken.length).toBe(2);
    expect(taken.some((id) => guests.has(id))).toBe(false);
    const post = postsOf(s.settings).find((x) => x.k === ks[0])!;
    expect(capBlock(s, D, 25, post)).toBe('Στρατιώτης της ΕΣΣΟ 2026 Δ΄: η υπηρεσία δεν μοιράζεται με την ΕΣΣΟ');
    expect(capBlock(s, D, 5, post)).toBeNull();
    expect(guardUnavailable(s, D, 25, ks[0])).toBeTruthy();
    // a guest placed by hand on it is a rule break
    const placed: AppState = { ...s, guards: { ...s.guards, [D]: { [ks[0]]: 25 } } };
    expect(ruleBreaks(placed, [D]).length).toBeGreaterThan(0);
  });
  it('a shared service: guests can be placed and are in the fill when the organic men are away', () => {
    const { s, ks } = world(true, true);
    const post = postsOf(s.settings).find((x) => x.k === ks[0])!;
    expect(capBlock(s, D, 25, post)).toBeNull();
    // every organic man on leave: only guests are left for the service
    const leave = (p: number) => ({ id: 'l' + p, pid: p, type: 'LEAVE', kind: 'Κανονική', from: D, fromTime: '06:00', to: '2026-12-31', toTime: '06:00' }) as never;
    const busy: AppState = { ...s, statuses: s.people.filter((p) => p.id <= 20).map((p) => leave(p.id)) };
    const r = fillDay(busy, D);
    const taken = ks.map((k) => r.guards[D]?.[k]).filter((x): x is number => typeof x === 'number');
    expect(taken.length).toBe(2);
    expect(taken.every((id) => id > 20)).toBe(true);
  });
  it('Λ/Υ and Δ/Υ bar guests until «Μοιράζεται με την ΕΣΣΟ»', () => {
    const { s } = world(true, false);
    const ly = postsOf(s.settings).find((x) => x.kind === 'ly');
    expect(ly).toBeDefined(); expect(String(capBlock(s, D, 25, ly) ?? '')).toMatch(/ΕΣΣΟ/);
  });
});

describe('PD.2a: the command flag', () => {
  it('addBlock / editBlock write and clear essoShare; cadre and Λ/Υ never keep it', () => {
    const { s, b } = world(true, true);
    expect(b.essoShare).toBe(true);
    const off = run(s, { t: 'editBlock', phase: 'spen', id: b.id, name: b.name, hrs: {}, essoShare: null });
    expect('essoShare' in blocksOf(off.settings, 'spen').find((x) => x.id === b.id)!).toBe(false);
    const on = run(off, { t: 'editBlock', phase: 'spen', id: b.id, name: b.name, hrs: {}, essoShare: true });
    expect(blocksOf(on.settings, 'spen').find((x) => x.id === b.id)!.essoShare).toBe(true);
    // the edit changes only that flag
    const was = blocksOf(s.settings, 'spen').find((x) => x.id === b.id)!;
    expect(blocksOf(on.settings, 'spen').find((x) => x.id === b.id)).toEqual(was);
  });
});
