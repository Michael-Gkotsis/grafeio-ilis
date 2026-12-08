// «Ως το τέλος της περιόδου» / «Βάλ' τον για τις N μέρες» (P-196): the man goes on EVERY day of the «Ίδια άτομα»
// period, whoever was there; only the days he is away or on another seat stay, and the text names them with the reason.
// Only invented names.
import { describe, it, expect } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { addDays } from '../src/shared/dates';
import { fillDay, postsOf } from '../src/shared/rules';
import { daysTxt, putGroups, stayPut } from '../src/core/duty/stayPut';
import { fakeState } from './fixtures';
import type { AppState, Status } from '../src/shared/domain';

const T = '2026-12-01';
const ctx = { today: T, newId: () => 'n1' };
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const BLOCK = 'th';
const base = (days = 5): AppState =>
  run(fakeState(60), { t: 'editBlock', phase: 'sven', id: BLOCK, name: '', hrs: {}, stay: { days, from: T } });
const seat = (s: AppState) => postsOf(s.settings).filter((x) => x.block === BLOCK)[0];
const put = (s: AppState, d: string, k: string, pid: number): AppState => ({
  ...s,
  guards: { ...s.guards, [d]: { ...(s.guards[d] || {}), [k]: pid } },
});
const at = (s: AppState, d: string, k: string) => s.guards[d]?.[k];

/** A period where every day has another man in the seat (ids 11..15), and the man to put (id 3). */
function withOthers(): { s: AppState; k: string } {
  let s = base();
  const k = seat(s).k;
  for (let i = 0; i < 5; i++) s = put(s, addDays(T, i), k, 11 + i);
  return { s, k };
}

describe('Ίδια άτομα: ως το τέλος της περιόδου βάζει τον άνθρωπο ΚΑΘΕ μέρα', () => {
  it('αλλάζει και τις μέρες που τις κρατούν άλλοι, και η αναίρεση είναι μία', () => {
    const { s, k } = withOthers();
    const d2 = addDays(T, 1);
    const r = apply(s, { t: 'assign', date: d2, k, pid: 3, force: 'δοκιμή', toEnd: true }, ctx);
    for (const i of [1, 2, 3, 4]) expect(at(r.state, addDays(T, i), k)).toBe(3);
    expect(at(r.state, T, k)).toBe(11); // before the chosen day nothing changes
    expect(r.text).toContain('άλλαξαν 03, 04, 05/12');
  });
  it('η άδεια τον κρατά έξω εκείνη τη μέρα: μένει ο άλλος και το κείμενο λέει γιατί', () => {
    const { s, k } = withOthers();
    const st = { id: 'L1', pid: 3, type: 'LEAVE', kind: 'Κανονική', from: addDays(T, 3), to: addDays(T, 3) } as Status;
    const withLeave = { ...s, statuses: [...s.statuses, st] };
    const r = apply(withLeave, { t: 'assign', date: addDays(T, 1), k, pid: 3, force: 'δοκιμή', toEnd: true }, ctx);
    expect(at(r.state, addDays(T, 3), k)).toBe(14);
    expect(at(r.state, addDays(T, 2), k)).toBe(3);
    expect(at(r.state, addDays(T, 4), k)).toBe(3);
    expect(r.text).toMatch(/δεν άλλαξαν 04\/12 \(/);
  });
  it('άλλη θέση την ίδια μέρα: η μέρα δεν αλλάζει', () => {
    const { s, k } = withOthers();
    const other = postsOf(s.settings).find((x) => x.k !== k && x.block !== BLOCK)!;
    const busy = put(s, addDays(T, 2), other.k, 3);
    const plan = stayPut(busy, seat(s), addDays(T, 1), 3);
    expect(plan.skip.map((x) => x.date)).toEqual([addDays(T, 2), addDays(T, 3)]);
    expect(plan.skip[0].why).toMatch(/Ήδη/);
    expect(plan.skip[1].why).toMatch(/ανάπαυση/); // the rest rule after the other duty is a hard rule too
    expect(plan.put.map((x) => x.date)).toEqual([addDays(T, 4)]);
  });
  it('το όριο υπηρεσιών δεν τον κρατά έξω (μόνο ο Michael αλλάζει ομάδα)', () => {
    const { s } = withOthers();
    const lim = { ...s, rules: { ...s.rules, dutyMax: 1, dutyMaxPer: 'month' as const } };
    const plan = stayPut(lim, seat(s), addDays(T, 1), 3);
    expect(plan.skip).toEqual([]);
    expect(plan.put).toHaveLength(3);
  });
  it('οι ομάδες ανθρώπων και οι μέρες με λόγια', () => {
    const { s } = withOthers();
    const plan = stayPut(s, seat(s), T, 3);
    expect(putGroups(plan.put).map((g) => g.was)).toEqual([12, 13, 14, 15]);
    expect(daysTxt(['2026-01-24', '2026-01-22', '2026-01-23'])).toBe('22, 23, 24/01');
    expect(daysTxt(['2026-01-31', '2026-02-01'])).toBe('31/01 και 01/02');
  });
});

describe('Ίδια άτομα: όταν ανοίγει σε υπηρεσία που έχει ήδη ονόματα (P-196 a)', () => {
  const edit = (s: AppState, days: number) =>
    apply(s, { t: 'editBlock', phase: 'sven', id: BLOCK, name: '', hrs: {}, stay: { days, from: T } }, ctx);
  it('το κείμενο λέει ότι δεν έγιναν ομάδες και τα ονόματα δεν αλλάζουν', () => {
    const k = seat(fakeState(60)).k;
    let s = fakeState(60);
    for (let i = 0; i < 4; i++) s = put(s, addDays(T, i), k, 11 + i);
    const r = edit(s, 7);
    expect(r.text).toContain('Οι μέρες 01/12–04/12 έχουν ήδη άλλα ονόματα: δεν έγιναν ομάδες.');
    expect(r.text).toContain('«Ως το τέλος της περιόδου»');
    expect(r.state.guards).toEqual(s.guards);
  });
  it('χωρίς ονόματα ή με την ίδια ρύθμιση δεν λέει τίποτα', () => {
    expect(edit(fakeState(60), 7).text).not.toContain('άλλα ονόματα');
    const k = seat(fakeState(60)).k;
    const s = put(base(7), T, k, 11);
    expect(edit(s, 7).text).not.toContain('άλλα ονόματα');
  });
});

describe('Ίδια άτομα: το γέμισμα κρατά την ομάδα και πάνω από το όριο (P-196 b)', () => {
  const filled = () => {
    const s = base(5);
    const ks = postsOf(s.settings)
      .filter((x) => x.block === BLOCK)
      .map((x) => x.k);
    return { s: run(s, { t: 'autofillRange', dates: [T] }), ks };
  };
  it('όποιος έφτασε το όριο μένει στη θέση της ομάδας του και βγαίνει προειδοποίηση', () => {
    const { s, ks } = filled();
    const tight = { ...s, rules: { ...s.rules, dutyMax: 1, dutyMaxPer: 'month' as const } };
    const d2 = addDays(T, 1);
    const r = fillDay(tight, d2);
    for (const k of ks) expect(r.guards[d2]?.[k]).toBe(at(s, T, k));
    expect(r.warn.filter((w) => /όριο 1, μένει στην ομάδα της/.test(w)).length).toBe(ks.length);
    expect(r.warn[0]).toMatch(/^.+ .\.: 2η υπηρεσία του μήνα, όριο 1, μένει στην ομάδα της /);
  });
  it('η άδεια τον βγάζει από την ομάδα ακόμα και πάνω από το όριο', () => {
    const { s, ks } = filled();
    const man = at(s, T, ks[0])!;
    const d2 = addDays(T, 1);
    const away = { id: 'L9', pid: man, type: 'LEAVE', kind: 'Κανονική', from: d2, to: d2 } as Status;
    const tight = { ...s, statuses: [away], rules: { ...s.rules, dutyMax: 1, dutyMaxPer: 'month' as const } };
    expect(fillDay(tight, d2).guards[d2]?.[ks[0]]).not.toBe(man);
  });
  it('«Άδειασε τη μέρα» και ξανά αυτόματα: η ομάδα της περιόδου ξαναμπαίνει (και πάνω από το όριο)', () => {
    const { s, ks } = filled();
    const d3 = addDays(T, 2);
    const full = run(
      { ...s, rules: { ...s.rules, dutyMax: 1, dutyMaxPer: 'month' as const } },
      { t: 'autofillRange', dates: [addDays(T, 1), d3] },
    );
    const cleared = run(full, { t: 'clearDay', date: d3 });
    expect(cleared.guards[d3]).toBeUndefined();
    const again = run(cleared, { t: 'autofillRange', dates: [d3] });
    for (const k of ks) expect(at(again, d3, k)).toBe(at(s, T, k));
  });
  it('χωρίς όριο καμία προειδοποίηση για ομάδα', () => {
    const { s } = filled();
    expect(fillDay(s, addDays(T, 1)).warn.filter((w) => /μένει στην ομάδα/.test(w))).toEqual([]);
  });
});
