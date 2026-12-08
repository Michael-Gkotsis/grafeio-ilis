// biome-ignore-all format: dense test code, one line per check
// Michael 8/12: «Ανάπαυση» (rules.restDays) holds ALWAYS in every fill, also in a small unit (the 4/12 exception «one duty with
// no rest day», main #563, is gone). A seat only the rest days stop stays empty, with the normal empty-seat warning.
// Only the manual picker «παρά τον κανόνα» may break it. Made-up names.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { fillStep, monthRange } from '../src/core/cadre/monthFill';
import { emptyState, blocksOf, type AppState, type Person, type Status } from '../src/shared/domain';
import { addDays, daysBetween } from '../src/shared/dates';
import { fillDay, postsOn } from '../src/shared/rules';
import { fakeState } from './fixtures';

const T = '2026-11-28';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: '2026-10-01', newId: () => 'r' + ++n }).state;
const leave = (pid: number, from: string, to: string): Status => ({ id: 'l' + pid + from, pid, type: 'LEAVE', kind: 'Κανονική', from, fromTime: '06:00', to, toTime: '06:00' }) as never;
const person = (i: number): Person => ({ ...fakeState(1).people[0], id: i, rank: 'ΣΤΡ', last: 'ΔΟΚΙΜΙΟΣ ' + i, asm: String(i), post: null, si: 'Ι1', room: 1 });

// the days of every man; two different duty days closer than rest+1 break the rest (same-day seats are the 2nd duty, not a break)
function restBreaks(s: AppState, rest: number): string[] {
  const days = new Map<number, string[]>();
  const fixed = new Set(Object.values(s.settings.fixed || {}));
  for (const d of Object.keys(s.guards).sort()) for (const pid of new Set(Object.values(s.guards[d]))) if (!fixed.has(pid)) days.set(pid, [...(days.get(pid) || []), d]);
  return [...days].flatMap(([pid, ds]) => ds.flatMap((d, i) => (i && daysBetween(ds[i - 1], d) - 1 <= rest ? [pid + ': ' + ds[i - 1] + ' ' + d] : [])));
}
function month(s: AppState): { st: AppState; warn: string[]; empty: number } {
  let st = s; const warn: string[] = []; let empty = 0;
  for (const d of monthRange(s, 'next', T).dates) { const r = fillStep(st, d); st = r.state; warn.push(...r.warn); empty += r.empty; }
  return { st, warn, empty };
}
// a unit with 2 duties a day allowed: 4 gate seats, fixed Λ/Υ-Δ/Υ
function unit(people: number): AppState {
  let s: AppState = { ...emptyState(), people: Array.from({ length: people }, (_, i) => person(i + 1)) };
  s = { ...s, rules: { ...s.rules, noConsecHol: false }, settings: { ...s.settings, phase: 'spen' } };
  s = run(s, { t: 'setSettings', settings: { mode: 'unit' }, text: 'μονάδα' });
  for (const b of blocksOf(s.settings, 'spen')) if (b.kind !== 'ly') s = run(s, { t: 'setBlock', phase: 'spen', id: b.id, patch: { hidden: true } });
  for (const [name, hrs] of [['ΠΥΛΗ Α', '08:00 → 12:00'], ['ΠΥΛΗ Β', '08:00 → 12:00'], ['ΚΕΠΙΚ', '16:00 → 20:00']]) s = run(s, { t: 'addBlock', phase: 'spen', name, kind: 'other', armed: false, n: 1, per: 1, hrs });
  return { ...s, settings: { ...s.settings, fixed: { ly: 1, dy: 2 } } };
}

describe('η ανάπαυση τηρείται πάντα στη συμπλήρωση του μήνα', () => {
  for (const rest of [1, 2])
    for (const [name, make] of [
      ['μεγάλη μονάδα', () => fakeState(60)],
      ['μικρή μονάδα', () => fakeState(16)],
      ['μονάδα με λίγους και 2 υπηρεσίες τη μέρα', () => unit(6)],
      ['μονάδα με 10 άτομα', () => unit(10)],
    ] as [string, () => AppState][])
      it(name + ', ανάπαυση ' + rest + ': καμία υπηρεσία πιο κοντά από την ανάπαυση, και οι κενές θέσεις έχουν ειδοποίηση', () => {
        const s0 = make(); const sw = (x: AppState): AppState => ({ ...x, rules: { ...x.rules, noConsecHol: true, dutyMax: 12, dutyMaxPer: 'month' } });   // holiday fallback and the limit of duties stay on
        // leaves (back during the month) and a new man (`inOn`)
        const s: AppState = { ...sw(s0), rules: { ...sw(s0).rules, restDays: rest }, statuses: [leave(4, '2026-12-03', '2026-12-12'), leave(5, '2026-12-08', '2026-12-20')], people: s0.people.map((p) => (p.id === 7 ? { ...p, inOn: '2026-12-10' } : p)) };
        const { st, warn, empty } = month(s);
        expect(Object.values(st.guards).filter((g) => Object.keys(g).length).length).toBeGreaterThan(20);   // the month was really filled
        expect(restBreaks(st, rest)).toEqual([]);
        // a seat that stayed empty is told: every empty seat of the filled days has the empty-seat warning of its day
        const left = monthRange(s, 'next', T).dates.reduce((a, d) => a + postsOn(st.settings, d).filter((x) => !st.guards[d]?.[x.k]).length, 0);
        expect(empty).toBeGreaterThanOrEqual(left > 0 ? 1 : 0);
        if (empty) expect(warn.length).toBeGreaterThan(0);
      });
});

describe('μία θέση που την κρατά έξω μόνο η ανάπαυση μένει κενή (όχι πια «χωρίς ανάπαυση»)', () => {
  it('μικρή μονάδα: κανείς δεν μπαίνει με ανάπαυση σπασμένη, και δεν βγαίνει ειδοποίηση «χωρίς ανάπαυση»', () => {
    const s0 = unit(5); const D = '2026-11-25';
    const keys = ['ΠΥΛΗ Α', 'ΠΥΛΗ Β', 'ΚΕΠΙΚ'].map((l) => postsOn(s0.settings, D).find((x) => x.label.startsWith(l))!.k);
    const guards: AppState['guards'] = {}; for (let i = 0; i < 15; i++) guards[addDays(D, -40 + 2 * i)] = { [keys[2]]: 3 };
    guards[addDays(D, -1)] = { [keys[0]]: 4, [keys[1]]: 5 };
    const s: AppState = { ...s0, rules: { ...s0.rules, restDays: 1 }, guards };
    const r = fillDay(s, D); const g = r.guards[D];
    for (const k of keys) expect([4, 5]).not.toContain(g[k]);   // they had duty yesterday
    expect(r.warn.join(' | ')).not.toMatch(/χωρίς ανάπαυση/);
    expect(restBreaks({ ...s, guards: { ...s.guards, [D]: g } }, 1)).toEqual([]);
  });
});
