// «Ίδια άτομα για X μέρες» (BlockDef.stay): η 1η μέρα της περιόδου από τη δικαιοσύνη, οι άλλες κρατούν την ομάδα, ανάπαυση μόνο έξω από την περίοδο,
// αντικαταστάτης για μία μέρα, μόνιμος νικά, αλλαγή με το χέρι «μόνο αυτή τη μέρα / ως το τέλος», μία αναίρεση, χωρίς stay όλα όπως πάντα.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply, type Command } from '../src/shared/commands';
import { addDays } from '../src/shared/dates';
import { fillStep } from '../src/core/cadre/monthFill';
import { postsOf, ruleBlock } from '../src/shared/rules';
import { stayPos } from '../src/core/duty/stay';
import { Store } from '../src/main/db';
import { fakeState } from './fixtures';
import type { AppState } from '../src/shared/domain';

const T = '2026-12-01'; // Τρίτη
const ctx = {
  today: T,
  newId: (() => {
    let i = 0;
    return () => 'n' + ++i;
  })(),
};
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const days = (n: number, from = T) => Array.from({ length: n }, (_, i) => addDays(from, i));
const BLOCK = 'th';
const withStay = (s: AppState, n = 3, from = T): AppState =>
  run(s, { t: 'editBlock', phase: s.settings.phase || 'sven', id: BLOCK, name: '', hrs: {}, stay: { days: n, from } });
const seatsOf = (s: AppState) => postsOf(s.settings).filter((x) => x.block === BLOCK);
const fill = (s: AppState, ds: string[]) => run(s, { t: 'autofillRange', dates: ds });
const at = (s: AppState, d: string, k: string) => (s.guards[d] || {})[k];

describe('Ίδια άτομα για X μέρες', () => {
  it('η φόρμα: 2–31 μέρες, κλείσιμο με null', () => {
    const s = withStay(fakeState(60), 7);
    expect(postsOf(s.settings).find((x) => x.block === BLOCK)!.stay).toEqual({ days: 7, from: T });
    expect(() =>
      run(fakeState(60), { t: 'editBlock', phase: 'sven', id: BLOCK, name: '', hrs: {}, stay: { days: 1, from: T } }),
    ).toThrow();
    expect(() =>
      run(fakeState(60), { t: 'editBlock', phase: 'sven', id: BLOCK, name: '', hrs: {}, stay: { days: 32, from: T } }),
    ).toThrow();
    const off = run(s, { t: 'editBlock', phase: 'sven', id: BLOCK, name: '', hrs: {}, stay: null });
    expect(postsOf(off.settings).find((x) => x.block === BLOCK)!.stay).toBeUndefined();
  });
  it('η περίοδος: μέρα n από X, μετρά από το «από»', () => {
    expect(stayPos({ days: 7, from: T }, '2026-12-03')).toMatchObject({ n: 3, start: T, end: '2026-12-07' });
    expect(stayPos({ days: 7, from: T }, '2026-12-08')).toMatchObject({ n: 1, start: '2026-12-08' });
    expect(stayPos({ days: 7, from: T }, '2026-11-30')).toBeNull();
    expect(stayPos(undefined, T)).toBeNull();
  });
  it('1η μέρα με δικαιοσύνη, μέρες 2..X οι ίδιοι στις ίδιες θέσεις, μετά νέα ομάδα (γέμισμα 2 περιόδων)', () => {
    const s = withStay(fakeState(120), 3);
    const ks = seatsOf(s).map((x) => x.k);
    const r = fill(s, days(6));
    for (const k of ks) {
      expect(at(r, T, k)).toBeTruthy();
      expect(at(r, addDays(T, 1), k)).toBe(at(r, T, k));
      expect(at(r, addDays(T, 2), k)).toBe(at(r, T, k));
      expect(at(r, addDays(T, 4), k)).toBe(at(r, addDays(T, 3), k));
      expect(at(r, addDays(T, 5), k)).toBe(at(r, addDays(T, 3), k));
    }
    const team1 = new Set(ks.map((k) => at(r, T, k))),
      team2 = new Set(ks.map((k) => at(r, addDays(T, 3), k)));
    expect([...team2].some((p) => team1.has(p))).toBe(false); // η νέα ομάδα από όσους έχουν λιγότερες υπηρεσίες
    // το ίδιο με μέρα-μέρα όπως η οθόνη
    let st = s;
    for (const d of days(6)) st = fillStep(st, d).state;
    expect(st.guards[addDays(T, 4)]).toEqual(r.guards[addDays(T, 4)]);
  });
  it('η ανάπαυση δεν σταματά μέσα στην περίοδο, μετράει μετά από την τελευταία μέρα', () => {
    const s = withStay(fakeState(120), 3);
    const k = seatsOf(s)[0].k;
    const r = fill(s, days(3));
    const p = at(r, T, k)!;
    expect(ruleBlock(r, addDays(T, 1), p, undefined, k)).toBeNull(); // μέσα στην περίοδο
    expect(ruleBlock(r, addDays(T, 3), p, undefined, k)).toMatch(/ανάπαυση/); // την επόμενη της τελευταίας μέρας
    expect(ruleBlock(r, T, p, undefined, k)).toBeNull();
    const r2 = fill(s, days(4));
    expect(at(r2, addDays(T, 3), k)).not.toBe(p);
    // η μέρα πριν την 1η μέρα της περιόδου μετρά ως ανάπαυση για την ομάδα
    expect(ruleBlock(r, addDays(T, -1), p, undefined, k)).toMatch(/ανάπαυση/);
  });
  it('αντικαταστάτης μόνο για μία μέρα, την επόμενη γυρίζει ο ίδιος', () => {
    const s = withStay(fakeState(120), 5);
    const k = seatsOf(s)[0].k;
    let r = fill(s, days(2));
    const p = at(r, T, k)!;
    r = {
      ...r,
      statuses: [
        ...r.statuses,
        { id: 'zz', pid: p, type: 'LEAVE', kind: 'Κανονική', from: addDays(T, 2), to: addDays(T, 2) } as never,
      ],
    };
    r = fill(r, days(5));
    const rep = at(r, addDays(T, 2), k);
    expect(rep).toBeTruthy();
    expect(rep).not.toBe(p);
    expect(at(r, addDays(T, 3), k)).toBe(p);
    expect(at(r, addDays(T, 4), k)).toBe(p);
  });
  it('ο μόνιμος της θέσης νικά την περίοδο', () => {
    let s = withStay(fakeState(120), 4);
    const k = seatsOf(s)[0].k;
    s = { ...s, settings: { ...s.settings, fixed: { ...(s.settings.fixed || {}), [k]: 3 } } };
    const r = fill(s, days(4));
    for (const d of days(4)) expect(at(r, d, k)).toBe(3);
  });
  it('με το χέρι «μόνο αυτή τη μέρα» και «ως το τέλος της περιόδου»', () => {
    const s = withStay(fakeState(120), 5);
    const k = seatsOf(s)[0].k;
    const r = fill(s, days(5));
    const old = at(r, T, k)!;
    const nw = r.people
      .filter((p) => !p.post) // P-034: the first man with no duty is man 6 (a ΚΨΜ post), who cannot take the seat
      .map((p) => p.id)
      .find((id) => !Object.values(r.guards).some((g) => Object.values(g).includes(id)))!;
    const d2 = addDays(T, 1);
    const one = apply(r, { t: 'assign', date: d2, k, pid: nw, force: 'δοκιμή' }, ctx).state;
    expect(at(one, d2, k)).toBe(nw);
    expect(at(one, addDays(T, 2), k)).toBe(old);
    const end = apply(r, { t: 'assign', date: d2, k, pid: nw, force: 'δοκιμή', toEnd: true }, ctx).state;
    for (const i of [1, 2, 3, 4]) expect(at(end, addDays(T, i), k)).toBe(nw);
    expect(at(end, T, k)).toBe(old); // οι προηγούμενες μέρες δεν αλλάζουν
    // κενές μέρες παίρνουν τον νέο· και οι μέρες που τις κρατά άλλος (P-196, Michael 7/12: ο ίδιος ΚΑΘΕ μέρα της περιόδου)
    const other = at(r, addDays(T, 3), seatsOf(s)[1].k)!;
    const g = { ...end.guards };
    g[addDays(T, 3)] = { ...g[addDays(T, 3)] };
    delete g[addDays(T, 3)][k];
    g[addDays(T, 4)] = { ...g[addDays(T, 4)], [k]: other };
    const end2 = apply(
      { ...r, guards: g },
      { t: 'assign', date: d2, k, pid: nw, force: 'δοκιμή', toEnd: true },
      ctx,
    ).state;
    expect(at(end2, addDays(T, 3), k)).toBe(nw);
    expect(at(end2, addDays(T, 4), k)).toBe(nw);
    // ό,τι έχει περάσει (πριν τη μέρα) δεν αγγίζεται
  });
  it('μία αναίρεση γυρίζει όλο το «ως το τέλος»', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gipl-'));
    const st = new Store(dir, path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'));
    await st.open();
    const s0 = fill(withStay(fakeState(120), 5), days(5));
    st.commit(s0);
    const before = JSON.stringify(st.state.guards);
    const k = seatsOf(st.state)[0].k;
    const nw = st.state.people
      .filter((p) => !p.post) // P-034: see above
      .map((p) => p.id)
      .find((id) => !Object.values(st.state.guards).some((g) => Object.values(g).includes(id)))!;
    const patch = st.commit(
      apply(st.state, { t: 'assign', date: addDays(T, 1), k, pid: nw, force: 'δοκιμή', toEnd: true }, ctx).state,
    );
    expect(at(st.state, addDays(T, 4), k)).toBe(nw);
    st.revert(patch);
    expect(JSON.stringify(st.state.guards)).toBe(before);
    st.close();
  });
  it('χωρίς stay τίποτα δεν αλλάζει: οι ίδιες υπηρεσίες με την ίδια συμπλήρωση', () => {
    const s = fakeState(120);
    const a = fill(s, days(6));
    const off = run(withStay(s, 3), { t: 'editBlock', phase: 'sven', id: BLOCK, name: '', hrs: {}, stay: null });
    expect(fill(off, days(6)).guards).toEqual(a.guards);
    const k = seatsOf(a)[0].k;
    expect(at(a, T, k) === at(a, addDays(T, 1), k)).toBe(false); // η ανάπαυση ισχύει όπως πάντα
  });
});
