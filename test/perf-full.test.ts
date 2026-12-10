// biome-ignore-all format: moved from test/perf.test.ts as it is (dense lines); the checks are the same
// Φύλακας απόδοσης, οι νέες λειτουργίες (έλεγχος 25/11, Π7): ίδια όρια και ίδιες μετρήσεις με το test/perf.test.ts, σε δικό τους
// αρχείο ώστε το χτίσιμο της κατάστασης (bench/state.ts full, το μεγαλύτερο μέρος του χρόνου) να τρέχει παράλληλα με τα υπόλοιπα.
// Τα όρια είναι πολύ πάνω από τους σημερινούς χρόνους: πιάνουν μόνο πραγματική χειροτέρευση. Λεπτομέρειες: npm run bench:full.
import { describe, it, expect } from 'vitest';
import { apply } from '../src/shared/commands';
import { addDays } from '../src/shared/dates';
import { benchState } from '../bench/state';
import { autoFill, dutySheet, monthCheck } from '../src/shared/cadreDuty';
import { registry } from '../src/core/assets/assets';

const END = '2026-10-16';
const ms = (f: () => unknown) => { const a = performance.now(); f(); return performance.now() - a; };

describe('απόδοση με ρεαλιστικά δεδομένα', () => {
  const ctx = { today: END, newId: (() => { let i = 0; return () => 'p' + ++i; })() };
  // έλεγχος 25/11 (Π7): και ό,τι μπήκε 13/11–24/11 (bench/state.ts full): 30 υπηρεσίες ως 10 άτομα/νούμερο, «Μόνο στελέχη», μόνιμα,
  // όριο, 60 στελέχη με πρόγραμμα, 620 εγγραφές μητρώου. Σημερινοί χρόνοι: ~10 ms η καθεμία, η αυτόματη στρατιωτών ~100 θέσεων ~200 ms
  it('νέες λειτουργίες (στελέχη, μητρώο, πολλές υπηρεσίες) μένουν γρήγορες', () => {
    const f = benchState({ n: 180, days: 35, end: END, full: true });
    expect(f.assets!.length).toBeGreaterThan(600); expect(f.cadreDuties!.length).toBeGreaterThan(50);
    expect(ms(() => autoFill(f, addDays(END, 20).slice(0, 7)))).toBeLessThan(300);
    expect(ms(() => dutySheet(f, END.slice(0, 7)))).toBeLessThan(200);
    expect(ms(() => monthCheck(f, END.slice(0, 7)))).toBeLessThan(200);
    expect(ms(() => registry({ ...f, assets: [...f.assets!] }))).toBeLessThan(200);
    expect(ms(() => apply(f, { t: 'autofill', date: addDays(END, 1) }, ctx))).toBeLessThan(4000);
  }, 60_000);
});
