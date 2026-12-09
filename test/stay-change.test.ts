// «Αλλαγή στις» και «Επόμενη ομάδα» των «Ίδια άτομα για X μέρες»: η ώρα αλλαγής στους ελέγχους αδειών, την 1η μέρα πρώτα όσοι είναι ελεύθεροι
// όλες τις μέρες (αλλιώς ο πιο ελεύθερος με ⚠), η ομάδα δεν αλλάζει μέσα στην περίοδο, και το «Πρότεινε για τις κενές» (stayNext). Μόνο ψεύτικα ονόματα.
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import React from 'react';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply, type Command } from '../src/shared/commands';
import { addDays } from '../src/shared/dates';
import { dutyBlock, fillDay, postsOf } from '../src/shared/rules';
import { stayFree } from '../src/core/duty/stayFree';
import { stayPick } from '../src/core/duty/stayPick';
import { Store } from '../src/main/db';
import { fakeState } from './fixtures';
import { StoreCtx, type StoreValue } from '../src/renderer/store';
import { StayNextBox } from '../src/renderer/pages/guard/ui/StayNextBox';
import { BlockForm, useBlockForm } from '../src/renderer/blockForm';
import { blocksOf, type AppState, type Status } from '../src/shared/domain';

// τα παράθυρα ζωγραφίζονται με react-dom/server (χωρίς DOM): η πύλη (portal) δίνει απλώς το περιεχόμενο
vi.mock('react-dom', async (orig) => ({
  ...(await orig<typeof import('react-dom')>()),
  createPortal: (c: unknown) => c,
}));
(globalThis as any).document = { body: {} };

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
const withStay = (s: AppState, n: number, at?: string, from = T): AppState =>
  run(s, {
    t: 'editBlock',
    phase: 'sven',
    id: BLOCK,
    name: '',
    hrs: {},
    stay: { days: n, from, ...(at ? { at } : {}) },
  });
const seatsOf = (s: AppState) => postsOf(s.settings).filter((x) => x.block === BLOCK);
const at = (s: AppState, d: string, k: string) => (s.guards[d] || {})[k];
let n = 0;
const leave = (pid: number, from: string, to: string, extra: Partial<Status> = {}): Status =>
  ({ id: 'L' + ++n, pid, type: 'LEAVE', kind: 'Κανονική', from, to, ...extra }) as Status;
const withSt = (s: AppState, ...l: Status[]): AppState => ({ ...s, statuses: [...s.statuses, ...l] });
const block = (s: AppState, d: string, pid: number, k = seatsOf(s)[0].k) =>
  dutyBlock(s.statuses, d, pid, postsOf(s.settings).find((x) => x.k === k)!, s.settings.lists);

describe('Αλλαγή στις: ώρες στους ελέγχους αδειών', () => {
  it('το πεδίο: ΩΩ:ΛΛ, κενό = αφαιρείται, λάθος ώρα = σφάλμα', () => {
    const s = withStay(fakeState(60), 4, '10:00');
    expect(postsOf(s.settings).find((x) => x.block === BLOCK)!.stay).toEqual({ days: 4, from: T, at: '10:00' });
    expect(postsOf(withStay(s, 4)!.settings).find((x) => x.block === BLOCK)!.stay).toEqual({ days: 4, from: T });
    expect(() => withStay(fakeState(60), 4, '25:00')).toThrow();
  });
  it('1η μέρα: επιστροφή 09:00 μπαίνει, 11:00 όχι (ώρα αλλαγής 10:00)', () => {
    const s = withStay(fakeState(60), 4, '10:00');
    expect(block(withSt(s, leave(7, '2026-11-25', T, { toTime: '09:00' })), T, 7)).toBeNull();
    expect(block(withSt(s, leave(7, '2026-11-25', T, { toTime: '11:00' })), T, 7)).toBeTruthy();
  });
  it('μέρα μετά την τελευταία: αναχώρηση 09:00 δεν μένει, 11:00 μένει ως το τέλος', () => {
    const s = withStay(fakeState(60), 4, '10:00');
    const last = addDays(T, 3),
      after = addDays(T, 4);
    expect(block(withSt(s, leave(7, after, addDays(after, 5), { fromTime: '09:00' })), last, 7)).toMatch(/Φεύγει/);
    expect(block(withSt(s, leave(7, after, addDays(after, 5), { fromTime: '11:00' })), last, 7)).toBeNull();
    // την ίδια μέρα δεν είναι τελευταία μέρα: η αναχώρηση της επόμενης δεν τον βγάζει σήμερα (θα τον κρίνει η επόμενη μέρα)
    expect(block(withSt(s, leave(7, addDays(T, 2), addDays(T, 5), { fromTime: '06:00' })), T, 7)).toBeNull();
    expect(
      block(withSt(s, leave(7, addDays(T, 2), addDays(T, 5), { fromTime: '06:00' })), addDays(T, 2), 7),
    ).toBeTruthy();
  });
  it('ενδιάμεση μέρα: επιστροφή οποιαδήποτε ώρα δεν αρκεί (όλη μέρα)', () => {
    const s = withStay(fakeState(60), 4, '10:00');
    const mid = addDays(T, 1);
    expect(block(withSt(s, leave(7, '2026-11-25', mid, { toTime: '05:00' })), mid, 7)).toBeTruthy();
    expect(block(withSt(s, leave(7, '2026-11-25', mid, { toTime: '05:00' })), T, 7)).toBeTruthy(); // και η 1η μέρα, αφού λείπει
  });
  it('κενή ώρα = όπως πριν: ίδια αποτελέσματα με και χωρίς «ίδια άτομα»', () => {
    const a = withStay(fakeState(60), 4),
      b = fakeState(60);
    for (const t of ['05:00', '09:00', '11:00', '15:00', '23:00'])
      for (const d of days(5)) {
        const l = leave(7, '2026-11-25', d, { toTime: t }),
          l2 = leave(7, d, addDays(d, 3), { fromTime: t });
        for (const st of [l, l2])
          for (const x of days(6)) expect(block(withSt(a, st), x, 7)).toBe(block(withSt(b, st), x, 7));
      }
  });
});

describe('Ελεύθεροι όλες τις μέρες πρώτα', () => {
  const others = (s: AppState, except: number[], from: string, extra: Partial<Status> = {}) =>
    s.people.filter((p) => !except.includes(p.id)).map((p) => leave(p.id, from, addDays(from, 20), extra));
  it('stayFree: ποιες μέρες και ως πότε μένει', () => {
    const s = withSt(
      withStay(fakeState(60), 4, '10:00'),
      leave(9, addDays(T, 2), addDays(T, 9), { fromTime: '06:00' }),
    );
    const f = stayFree(s, seatsOf(s)[0], T, 9);
    expect(f.free).toEqual([true, true, false, false]);
    expect(f.n).toBe(2);
    expect(f.until).toBe('Πέμ 03/12 06:00');
    expect(stayFree(s, seatsOf(s)[0], T, 8).n).toBe(4);
  });
  it('η 1η μέρα βάζει όσους μένουν όλες τις μέρες, χωρίς ⚠', () => {
    let s = withStay(fakeState(80), 4, '10:00');
    const ks = seatsOf(s).map((x) => x.k);
    const base = fillDay(s, T);
    const team = ks.map((k) => base.guards[T][k]);
    s = withSt(s, ...team.map((p) => leave(p, addDays(T, 2), addDays(T, 9)))); // όσοι θα έμπαιναν φεύγουν την 3η μέρα
    const r = fillDay(s, T);
    for (const k of ks) {
      const p = r.guards[T][k];
      expect(team).not.toContain(p);
      expect(stayFree(s, seatsOf(s).find((x) => x.k === k)!, T, p).n).toBe(4);
    }
    expect(r.warn.filter((w) => /μένει μόνο/.test(w))).toEqual([]);
  });
  it('κανείς άλλος ελεύθερος: μπαίνει όποιος μένει τις περισσότερες μέρες, με ⚠', () => {
    let s = withStay(fakeState(60), 4, '10:00');
    const ks = seatsOf(s).map((x) => x.k);
    s = withSt(s, ...others(s, [12], addDays(T, 2), { fromTime: '06:00' }), leave(12, addDays(T, 3), addDays(T, 20)));
    const r = fillDay(s, T);
    expect(r.guards[T][ks[0]]).toBe(12); // 3 από 4 μέρες: ο πιο ελεύθερος
    const w = r.warn.filter((x) => /μένει μόνο/.test(x));
    expect(w.length).toBeGreaterThan(0);
    expect(w[0]).toMatch(/^Τρί 01\/12 · .+ μένει μόνο ως Πέμ 03\/12 \(κανείς άλλος ελεύθερος και τις 4 μέρες\)$/);
    expect(r.warn.some((x) => /μένει μόνο ως Τετ 02\/12/.test(x) || /μένει μόνο ως Πέμ 03\/12/.test(x))).toBe(true);
  });
  it('η ομάδα δεν αλλάζει μέσα στην περίοδο, ούτε το ΣΚ', () => {
    const s = withStay(fakeState(120), 7, '10:00');
    const ks = seatsOf(s).map((x) => x.k); // Τρί 1/12 ως Δευ 7/12: περιλαμβάνει ΣΚ
    const r = run(s, { t: 'autofillRange', dates: days(8) });
    for (const k of ks) for (const d of days(7)) expect(at(r, d, k)).toBe(at(r, T, k));
    expect(ks.some((k) => at(r, addDays(T, 7), k) !== at(r, T, k))).toBe(true); // η επόμενη περίοδος έχει νέα ομάδα
  });
  it('η επιλογή: όσοι μένουν όλες τις μέρες πρώτα, οι άλλοι με τον λόγο', () => {
    const s = withSt(withStay(fakeState(60), 4, '10:00'), leave(9, addDays(T, 2), addDays(T, 9)));
    const p = stayPick(s, T, seatsOf(s)[0].k);
    const i9 = p.ord.findIndex((x) => x.pid === 9);
    const full = p.ord.filter((x) => x.f.n === 4).length;
    expect(i9).toBeGreaterThanOrEqual(full); // μετά από όλους τους ελεύθερους
    expect(p.ord.slice(0, full).every((x) => x.f.n === 4)).toBe(true);
  });
});

describe('Επόμενη ομάδα: «Πρότεινε για τις κενές»', () => {
  const NEXT = addDays(T, 4);
  const prep = () => {
    const s = withStay(fakeState(120), 4, '10:00');
    return { s: run(s, { t: 'autofillRange', dates: days(4) }), ks: seatsOf(s).map((x) => x.k) };
  };
  it('γεμίζει μόνο τις κενές θέσεις της υπηρεσίας, όλες τις μέρες της περιόδου, και δεν αγγίζει όποιον υπάρχει', () => {
    const { s, ks } = prep();
    const mine = s.people
      .filter((p) => !p.post) // P-034: the first man of the list with no duty is man 6 with a ΚΨΜ post: he cannot take these seats
      .map((p) => p.id)
      .find((id) => !Object.values(s.guards).some((g) => Object.values(g).includes(id)))!;
    const s1 = apply(s, { t: 'assign', date: NEXT, k: ks[0], pid: mine, toEnd: true }, ctx).state;
    const r = apply(s1, { t: 'stayNext', date: NEXT, block: BLOCK }, ctx).state;
    for (const d of days(4, NEXT)) expect(at(r, d, ks[0])).toBe(mine);
    for (const k of ks.slice(1)) {
      const p = at(r, NEXT, k);
      expect(p).toBeTruthy();
      for (const d of days(4, NEXT)) expect(at(r, d, k)).toBe(p);
    }
    const other = postsOf(s.settings).filter((x) => x.block !== BLOCK);
    for (const x of other) expect(at(r, NEXT, x.k)).toBeUndefined(); // οι άλλες υπηρεσίες μένουν κενές
    expect(() => apply(r, { t: 'stayNext', date: NEXT, block: BLOCK }, ctx)).toThrow(); // δεν έμεινε κενή θέση
  });
  it('δεν βάζει τον ίδιο τις μέρες που λείπει, και είναι ένα βήμα αναίρεσης', async () => {
    const { s, ks } = prep();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gipl-'));
    const st = new Store(dir, path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'));
    await st.open();
    st.commit(s);
    const before = JSON.stringify(st.state.guards);
    const probe = apply(s, { t: 'stayNext', date: NEXT, block: BLOCK }, ctx).state;
    const p0 = at(probe, NEXT, ks[0])!;
    const s2 = withSt(s, leave(p0, addDays(NEXT, 2), addDays(NEXT, 9), { fromTime: '06:00' }));
    const patch = st.commit(apply(s2, { t: 'stayNext', date: NEXT, block: BLOCK }, ctx).state);
    const r = st.state;
    const p = at(r, NEXT, ks[0])!;
    expect(stayFree(r, seatsOf(r)[0], NEXT, p).n).toBe(4); // τώρα διαλέγει όποιον μένει όλες τις μέρες
    st.revert(patch);
    expect(JSON.stringify(st.state.guards)).toBe(before);
    st.close();
  });
  it('«Αλλαγή…» (assign ως το τέλος): δεν τον βάζει τις μέρες που λείπει', () => {
    const { s, ks } = prep();
    const mine = s.people
      .filter((p) => !p.post) // P-034: the first man of the list with no duty is man 6 with a ΚΨΜ post: he cannot take these seats
      .map((p) => p.id)
      .find((id) => !Object.values(s.guards).some((g) => Object.values(g).includes(id)))!;
    const s2 = withSt(s, leave(mine, addDays(NEXT, 2), addDays(NEXT, 9), { fromTime: '06:00' }));
    const r = apply(s2, { t: 'assign', date: NEXT, k: ks[0], pid: mine, toEnd: true }, ctx).state;
    expect(at(r, NEXT, ks[0])).toBe(mine);
    expect(at(r, addDays(NEXT, 1), ks[0])).toBe(mine);
    expect(at(r, addDays(NEXT, 2), ks[0])).toBeUndefined();
    expect(at(r, addDays(NEXT, 3), ks[0])).toBeUndefined();
  });
  it('μόνο σε πρώτη μέρα περιόδου', () => {
    const { s } = prep();
    expect(() => apply(s, { t: 'stayNext', date: addDays(NEXT, 1), block: BLOCK }, ctx)).toThrow();
  });
});

describe('Οθόνη', () => {
  const store = (s: AppState) =>
    ({
      state: s,
      today: T,
      tomorrow: addDays(T, 1),
      run: async () => null,
      undoMark: () => ({ label: 'Αναίρεση', fn: () => {} }),
    }) as unknown as StoreValue;
  const draw = (s: AppState, el: React.ReactElement) =>
    renderToString(React.createElement(StoreCtx.Provider, { value: store(s) }, el));
  it('η «Επόμενη ομάδα»: περίοδος με ώρα, κενές θέσεις, ✓ και ⚠', () => {
    let s = run(withStay(fakeState(120), 4, '10:00'), { t: 'autofillRange', dates: days(8) });
    const ks = seatsOf(s).map((x) => x.k);
    const p = at(s, addDays(T, 4), ks[1])!;
    s = withSt(s, leave(p, addDays(T, 6), addDays(T, 12), { fromTime: '06:00' }));
    const g = { ...s.guards };
    g[addDays(T, 4)] = { ...g[addDays(T, 4)] };
    delete g[addDays(T, 4)][ks[2]];
    s = { ...s, guards: g };
    const b = blocksOf(s.settings).find((x) => x.id === BLOCK)!;
    const h = draw(s, React.createElement(StayNextBox, { b, date: T }));
    expect(h).toContain('Επόμενη ομάδα');
    expect(h).toContain('Πρότεινε για τις κενές');
    expect(h).toContain('Σάβ 05/12 10:00 → Τετ 09/12 10:00');
    expect(h).toContain('✓ ελεύθερος και τις 4 μέρες');
    expect(h).toContain('⚠ μόνο 2 από 4 · ως Δευ 07/12 06:00');
    expect(h).toContain('Κενή');
    expect(h).toContain('Αλλαγή…');
    // εκτός περιόδου «ίδια άτομα»: δεν ζωγραφίζεται τίποτα
    expect(draw(s, React.createElement(StayNextBox, { b, date: '2026-11-20' }))).toBe('');
  });
  it('η φόρμα υπηρεσίας έχει το πεδίο «Αλλαγή στις» μόνο με «Ίδια άτομα»', () => {
    const s = withStay(fakeState(60), 4, '10:00');
    const b = blocksOf(s.settings).find((x) => x.id === BLOCK)!;
    const F = () => {
      const form = useBlockForm(b, 'sven');
      return React.createElement(BlockForm, { form, id: 'x' });
    };
    const h = draw(s, React.createElement(F));
    expect(h).toContain('Αλλαγή στις');
    expect(h).toContain('value="10:00"');
    const b0 = blocksOf(withStay(fakeState(60), 4).settings).find((x) => x.id === BLOCK)!;
    expect(
      draw(
        withStay(fakeState(60), 4),
        React.createElement(() => React.createElement(BlockForm, { form: useBlockForm(b0, 'sven'), id: 'x' })),
      ),
    ).not.toContain('value="10:00"');
  });
});
