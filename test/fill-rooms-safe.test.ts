// «Συμπλήρωσε μόνο από θαλάμους…» δεν κλείνει ποτέ την εφαρμογή (PR 1.4, M-09): όποια κι αν είναι η επιλογή θαλάμων,
// η συμπλήρωση της μέρας, του ΠΣΚ και του μήνα τελειώνει, και ένα σφάλμα μέσα της γυρνά αποτυχία με ελληνικό μήνυμα.
// Μόνο ψεύτικα ονόματα.
import { describe, it, expect } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { fillDay } from '../src/shared/rules';
import { fillStep } from '../src/core/cadre/monthFill';
import { fakeState } from './fixtures';
import type { AppState } from '../src/shared/domain';

const D = '2026-10-12';
const ctx = { today: D, newId: () => 'n' };
const run = (s: AppState, c: Command) => apply(s, c, ctx);
const WEEKEND = ['2026-10-16', '2026-10-17', '2026-10-18'];

const away = (s: AppState, room: number): AppState => ({
  ...s,
  people: s.people.map((p) => (p.room === room ? { ...p, active: false } : p)),
});
const noRoom = (s: AppState): AppState => ({
  ...s,
  people: s.people.map((p, i) => (i % 3 ? p : { ...p, room: null })),
});

const CASES: [string, (s: AppState) => AppState, number[]][] = [
  ['θάλαμος χωρίς άνδρες', (s) => s, [9]],
  ['θάλαμος πάνω από τον αριθμό θαλάμων των ρυθμίσεων', (s) => s, [99, 1_000_000]],
  ['όλοι του θαλάμου εκτός δύναμης', (s) => away(s, 3), [3]],
  ['όλοι οι επιλεγμένοι θάλαμοι άδειοι', (s) => away(s, 2), [2, 9]],
  ['άνδρες χωρίς θάλαμο', noRoom, [1, 3]],
  ['λίγοι άνδρες', (s) => ({ ...s, people: s.people.slice(0, 6) }), [1, 3]],
  ['ο ίδιος θάλαμος, επαναλήψεις, αταξία', (s) => s, [3, 1, 3]],
];

describe('Συμπλήρωση από θαλάμους: δεν σκάει σε καμία περίπτωση', () => {
  for (const [name, mk, rooms] of CASES) {
    it(name, () => {
      const s = mk(fakeState(40));
      expect(() => fillDay(s, D, rooms)).not.toThrow();
      const a = run(s, { t: 'autofill', date: D, rooms });
      expect(a.state).toBeTruthy();
      const w = run(s, { t: 'autofillRange', dates: WEEKEND, rooms });
      expect(w.text).toContain('ΠΣΚ');
      expect(() => fillStep(s, D, rooms)).not.toThrow();
    });
  }
});

// the month fill with rooms, as `useMonthFill` could call it: one day after the other, in the day and the unit mode, with
// leaves, rest days, a duty of 7 more seats, a team that stays together and a room whose men are all away
function world(n: number, unit: boolean, rest: number, stay: boolean): AppState {
  let s = fakeState(n);
  if (unit) s = { ...s, settings: { ...s.settings, mode: 'unit' } };
  s = run(s, { t: 'addBlock', phase: s.settings.phase, name: 'ΕΞΤΡΑ', armed: false, n: 1, per: 7, hrs: '' }).state;
  if (stay) {
    const id = s.settings.blocks.find((b) => b.id === 'th2') ? 'th2' : s.settings.blocks[0].id;
    s = {
      ...s,
      settings: {
        ...s.settings,
        blocks: s.settings.blocks.map((b) => (b.id === id ? { ...b, stay: { days: 3 } as never } : b)),
      },
    };
  }
  const statuses = Array.from(
    { length: Math.round(n / 6) },
    (_, i) =>
      ({
        id: 'l' + i,
        pid: 2 + i,
        type: 'LEAVE',
        kind: 'Κανονική',
        from: '2026-12-02',
        fromTime: '06:00',
        to: '2026-12-09',
        toTime: '06:00',
      }) as never,
  );
  return { ...s, statuses, rules: { ...s.rules, restDays: rest, ...(unit ? { twoPerDay: 'last' as const } : {}) } };
}
const monthDays = Array.from({ length: 31 }, (_, i) => '2026-12-' + String(i + 1).padStart(2, '0'));

describe('Συμπλήρωση μήνα από θαλάμους', () => {
  for (const n of [12, 40, 90])
    for (const unit of [false, true])
      for (const rooms of [[1], [3, 1], [9], [2, 5, 7]]) {
        it(n + ' άτομα' + (unit ? ', μονάδα' : '') + ', θάλαμοι ' + rooms.join(','), () => {
          let st = world(n, unit, 1, rooms.length === 2);
          st = away(st, rooms[0]);
          for (const d of monthDays) {
            const r = fillStep(st, d, rooms);
            expect(typeof r.n).toBe('number');
            st = r.state;
          }
          expect(run(world(n, unit, 0, true), { t: 'autofillRange', dates: monthDays, rooms }).text).toContain('ΠΣΚ');
        }, 60000);
      }
});

describe('Το παράθυρο των θαλάμων και τα σφάλματα της συμπλήρωσης', () => {
  it('ένας στρατιώτης με θάλαμο 2 δισεκατομμύρια δεν φτιάχνει δισεκατομμύρια γραμμές', async () => {
    const { roomNumbers } = await import('../src/renderer/features/fill-rooms/model/roomList');
    expect(roomNumbers(8, [3, 2_000_000_000, 3, 0, -1, 1.5, NaN])).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 2_000_000_000]);
    expect(roomNumbers(NaN, [])).toEqual([]);
    const s = fakeState(20);
    s.people[0] = { ...s.people[0], room: 2_000_000_000 };
    expect(() => fillDay(s, D, [2_000_000_000])).not.toThrow();
  });
  it('σφάλμα μέσα στη συμπλήρωση: αποτυχία με ελληνικό μήνυμα, η κατάσταση δεν αλλάζει', async () => {
    const { guardedFill, fillFailText } = await import('../src/core/duty/fillFail');
    expect(() => guardedFill(() => (undefined as never as { x: number }).x)).toThrow(/^Η συμπλήρωση σταμάτησε/);
    expect(() =>
      guardedFill(() => {
        throw new Error('Ελληνικό μήνυμα');
      }),
    ).toThrow('Ελληνικό μήνυμα');
    expect(fillFailText('boom')).toMatch(/^Η συμπλήρωση σταμάτησε/);
    const s = fakeState(20);
    const bad = { ...s, settings: { ...s.settings, blocks: null as never } };
    let err = '';
    try {
      run(bad, { t: 'autofill', date: D, rooms: [1] });
    } catch (e) {
      err = (e as Error).message;
    }
    expect(err).toMatch(/[Ͱ-Ͽ]/);
  });
});
