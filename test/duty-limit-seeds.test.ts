// biome-ignore-all format: dense test, as the other ported duty tests
// Duty limit (Michael, 24/11: "a limit of 19 duties for someone, and then fill the others until they come even,
// and a warning when someone goes over the limit"). Soldiers: Rules.dutyMax/dutyMaxPer and Person.dutyMax; cadre: one
// monthly limit on soldier seats (cadreSeatLimit). Only fake names.
// The seed tests of duty-limit*.test.ts (60 days of autofill per seed), in their own file so they run in parallel with
// the rest of duty-limit.test.ts.
import { describe, it, expect } from 'vitest';
import { simulate } from './duty-sim';

const OVER = /πάνω από το όριο υπηρεσιών/;

describe('χωρίς όριο: η αυτόματη συμπλήρωση δεν αλλάζει', () => {
  // a limit nobody reaches goes through the whole new path and must give exactly what «χωρίς όριο» (no limit) gives
  for (const seed of [1, 2, 3, 4, 5, 11]) {
    it('σπόρος ' + seed + ': 60 μέρες, ίδιες θέσεις, κενά και ειδοποιήσεις', () => {
      const a = simulate({ seed, n: 40, days: 60 });
      const b = simulate({ seed, n: 40, days: 60, rules: { dutyMax: 999 } });
      const c = simulate({ seed, n: 40, days: 60, rules: { dutyMax: 999, dutyMaxPer: 'month' } });
      expect(JSON.stringify(b.s.guards)).toBe(JSON.stringify(a.s.guards));
      expect(JSON.stringify(c.s.guards)).toBe(JSON.stringify(a.s.guards));
      expect(JSON.stringify(b.log)).toBe(JSON.stringify(a.log));
      expect(a.log.some(l => l.warn.some(w => OVER.test(w)))).toBe(false);
    });
  }
  it('και η ρητή απουσία ορίου (dutyMax άδειο) δίνει τα ίδια', () => {
    const a = simulate({ seed: 7, n: 30, days: 30 }); const b = simulate({ seed: 7, n: 30, days: 30, rules: { dutyMax: undefined } });
    expect(JSON.stringify(b.s.guards)).toBe(JSON.stringify(a.s.guards));
  });
});
