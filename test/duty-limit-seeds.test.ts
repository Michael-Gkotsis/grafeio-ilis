// biome-ignore-all format: dense test, as the other ported duty tests
// Όριο υπηρεσιών (Michael, 24/11): «όριο 19 υπηρεσίες κάποιος και μετά να συμπληρώνει τους υπόλοιπους μέχρι να έρθουν even,
// και προειδοποίηση όταν ξεπερνάει το όριο». Στρατιώτες: Rules.dutyMax/dutyMaxPer και Person.dutyMax· στελέχη: ένα όριο του μήνα
// για θέσεις στρατιωτών (cadreSeatLimit). Μόνο ψεύτικα ονόματα.
// The seed tests of duty-limit*.test.ts (60 days of autofill per seed), in their own file so they run in parallel with
// the rest of duty-limit.test.ts.
import { describe, it, expect } from 'vitest';
import { simulate } from './duty-sim';

const OVER = /πάνω από το όριο υπηρεσιών/;

describe('χωρίς όριο: η αυτόματη συμπλήρωση δεν αλλάζει', () => {
  // όριο που δεν το φτάνει κανείς περνά από όλη τη νέα διαδρομή και πρέπει να δίνει ακριβώς ό,τι και το «χωρίς όριο»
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
