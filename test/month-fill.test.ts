// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// «Συμπλήρωση μήνα…»: οι μέρες κάθε επιλογής, μόνο κενές θέσεις μελλοντικών ημερών, ίδιο αποτέλεσμα με μέρα-μέρα (autofillRange),
// «Σταμάτα» κρατά ό,τι γέμισε, και μία αναίρεση τα γυρίζει όλα. Μόνο ψεύτικα ονόματα.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply, type Command } from '../src/shared/commands';
import { addDays } from '../src/shared/dates';
import { emptySeats, fillStep, monthDays, monthRange } from '../src/core/cadre/monthFill';
import { postsOf } from '../src/shared/rules';
import { Store } from '../src/main/shared/db/store';
import { fakeState } from './fixtures';
import type { AppState } from '../src/shared/domain';

const T = '2026-12-01';
const ctx = { today: T, newId: (() => { let i = 0; return () => 'n' + ++i; })() };
const run = (s: AppState, c: Command) => apply(s, c, ctx);
// το ίδιο που κάνει η οθόνη: βήματα μία μέρα τη φορά, μετά μία εντολή
function screen(s: AppState, dates: string[], stopAfter = dates.length) {
  let st = s; const filled: string[] = [];
  for (const d of dates.slice(0, stopAfter)) { st = fillStep(st, d).state; filled.push(d); }
  const { days, cadreList } = monthDays(s, st, filled);
  return { filled, r: run(s, { t: 'fillMonth', days, ...(cadreList ? { cadreList } : {}) }) };
}

describe('Συμπλήρωση μήνα: οι μέρες', () => {
  it('υπόλοιπο μήνα: από αύριο αν η σημερινή είναι γεμάτη, από σήμερα αν έχει κενές, ως το τέλος του μήνα', () => {
    const s = fakeState(60);
    expect(monthRange(s, 'rest', T).from).toBe(T);
    const full = run(s, { t: 'autofill', date: T }).state;
    expect(emptySeats(full, T)).toBe(0);
    const r = monthRange(full, 'rest', T);
    expect(r.from).toBe('2026-12-02'); expect(r.to).toBe('2026-12-31'); expect(r.dates).toHaveLength(30);
  });
  it('τελευταία μέρα του μήνα γεμάτη: δεν έχει τίποτα για το «υπόλοιπο»', () => {
    const s = fakeState(60); const L = '2026-12-31';
    const full = apply(s, { t: 'autofill', date: L }, { ...ctx, today: L }).state;
    expect(monthRange(full, 'rest', L).dates).toEqual([]);
  });
  it('όλος ο επόμενος μήνας (και αλλαγή χρονιάς)', () => {
    const s = fakeState(60); const r = monthRange(s, 'next', T);
    expect([r.from, r.to, r.days]).toEqual(['2027-01-01', '2027-01-31', 31]);
    expect(monthRange(s, 'next', '2026-01-15').to).toBe('2026-02-28');
  });
  it('δικό μου διάστημα: ως 62 μέρες, ποτέ περασμένες', () => {
    const s = fakeState(60);
    expect(monthRange(s, 'own', T, { from: T, to: addDays(T, 61) }).days).toBe(62);
    expect(monthRange(s, 'own', T, { from: T, to: addDays(T, 62) }).error).toMatch(/62/);
    expect(monthRange(s, 'own', T, { from: T, to: addDays(T, -1) }).error).toBeTruthy();
    const p = monthRange(s, 'own', T, { from: '2026-11-28', to: '2026-12-03' });
    expect(p.dates[0]).toBe(T); expect(p.dates).toHaveLength(3);
  });
});

describe('Συμπλήρωση μήνα: το γέμισμα', () => {
  const dates = Array.from({ length: 9 }, (_, i) => addDays(T, i + 1));
  it('το ίδιο αποτέλεσμα με το να γεμίσεις τις ίδιες μέρες μία-μία (autofillRange)', () => {
    const s = fakeState(120);
    const a = screen(s, dates).r.state; const b = run(s, { t: 'autofillRange', dates }).state;
    expect(a.guards).toEqual(b.guards); expect(a.cadreList).toEqual(b.cadreList);
    for (const d of dates) expect(Object.keys(a.guards[d] || {}).length).toBeGreaterThan(5);
  });
  it('μόνο κενές θέσεις και μόνο μέλλον: ό,τι υπάρχει και οι περασμένες μέρες μένουν', () => {
    let s = fakeState(120);
    const k = postsOf(s.settings)[0].k;
    s = run(s, { t: 'assign', date: dates[2], k, pid: 7, force: 'δοκιμή' }).state;
    const before = JSON.parse(JSON.stringify(s.guards));
    const r = screen(s, dates).r;
    expect(r.state.guards[dates[2]][k]).toBe(7);
    for (const d of Object.keys(before)) for (const kk in before[d]) expect(r.state.guards[d][kk]).toBe(before[d][kk]);
    expect(Object.keys(r.state.guards).filter(d => !before[d])).toEqual(dates.filter(d => !before[d]));
    expect(Object.keys(r.state.guards).some(d => d <= T && !before[d])).toBe(false);
    // εντολή με περασμένη μέρα ή θέση που γέμισε στο μεταξύ: δεν αλλάζει τίποτα εκεί
    expect(() => run(r.state, { t: 'fillMonth', days: [{ date: '2026-11-20', seats: { [k]: 9 } }, { date: dates[0], seats: { [k]: 9 } }] })).toThrow();
  });
  it('«Σταμάτα»: μένουν οι μέρες που γέμισαν, οι άλλες μένουν κενές, και είναι ίδιες με τις πρώτες μέρες του πλήρους γεμίσματος', () => {
    const s = fakeState(120);
    const part = screen(s, dates, 3), all = screen(s, dates);
    for (const d of dates.slice(0, 3)) expect(part.r.state.guards[d]).toEqual(all.r.state.guards[d]);
    for (const d of dates.slice(3)) expect(part.r.state.guards[d]).toBeUndefined();
    expect(part.r.text).toContain('3 μέρες');
  });
  it('μία αναίρεση γυρίζει όλο το γέμισμα', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gipl-'));
    const st = new Store(dir, path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm')); await st.open();
    st.commit(fakeState(120)); const before = JSON.stringify(st.state.guards);
    const r = screen(st.state, dates, 5).r;
    const patch = st.commit(r.state);
    expect(Object.keys(st.state.guards).length).toBeGreaterThanOrEqual(5);
    st.revert(patch);
    expect(JSON.stringify(st.state.guards)).toBe(before);
    st.close();
  });
});

describe('Συμπλήρωση μήνα: προειδοποιήσεις', () => {
  it('οι προειδοποιήσεις των ημερών (fillStep.warn) γράφονται στο ιστορικό με την ημερομηνία', () => {
    const s = fakeState(60); const k = postsOf(s.settings)[0].k;
    const st = fillStep(s, '2026-12-02').state; const { days } = monthDays(s, st, ['2026-12-02']);
    expect(Array.isArray(fillStep(s, '2026-12-02').warn)).toBe(true);
    const r = run(s, { t: 'fillMonth', days, warn: ['02/12 Α: μπήκε πάνω από το όριο υπηρεσιών (5/4)'] });
    expect(r.text).toContain('Χωρίς άλλη επιλογή: 02/12 Α: μπήκε πάνω από το όριο');
    expect(r.state.guards['2026-12-02'][k]).toBeDefined();
  });
});
