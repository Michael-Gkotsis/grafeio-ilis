// biome-ignore-all format: dense test code, one line per check
// PA.3 «Δύναμη στελεχών»: the numbers of the cadre are the ones of the ΗΚΑΙ (hkaiCounts), per row, per reason, per day.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { hkaiClassify, hkaiCounts } from '../src/core/duty/hkaiCount';
import { addDays } from '../src/shared/dates';
import { isKolCol } from '../src/core/people/hkRows';
import {
  cadreDay, cadreSeries, countOf, dutyChips, filterMembers, groupRows, hkTimeOf, reasonsOf, sameAsHkai, sexCounts,
} from '../src/renderer/pages/strength/model/cadreStrength';
import { allLine, cadreGroups, ALL_ROWS } from '../src/renderer/pages/strength/model/allView';
import { whoOf } from '../src/renderer/pages/strength/model/useCadreStrength';
import { fakeState } from './fixtures';

const D = '2026-11-17';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'x' + ++n }).state;

/** Eight cadre members: one in each kind of status, one with ΕΥ, one on a duty of the schedule, two plain. */
function world(): AppState {
  let s = fakeState(8);
  const rows: [string, string, string, 'Α' | 'Θ' | undefined][] = [
    ['ΙΛΧΟΣ', 'Ίλαρχοι', 'ΑΛΦΑ', 'Α'], ['ΑΝΘΛΓΟΣ', 'Ανθυπίλαρχοι-Ανθλγοι', 'ΒΗΤΑ', 'Θ'], ['ΛΧΙΑΣ', 'Λοχίες', 'ΓΑΜΜΑ', 'Α'],
    ['ΛΧΙΑΣ', 'Λοχίες', 'ΔΕΛΤΑ', 'Θ'], ['ΛΧΙΑΣ', 'Λοχίες', 'ΕΨΙΛΟΝ', undefined], ['ΑΛΧΙΑΣ', 'Αρχιλοχίες', 'ΖΗΤΑ', 'Α'],
    ['ΑΛΧΙΑΣ', 'Αρχιλοχίες', 'ΗΤΑ', 'Α'], ['ΛΧΙΑΣ', 'Λοχίες', 'ΘΗΤΑ', 'Α'],
  ];
  for (const [rank, hk, last, sex] of rows) s = run(s, { t: 'saveCadre', cadre: { rank, hk, last, first: 'ΔΟΚΙΜΗ', ...(sex ? { sex } : {}) } });
  const [a, b, c, d, e, , , h] = s.cadreList;
  s = run(s, { t: 'addCadreAbs', abs: { cid: a.id, kind: 'ka', from: D, to: '2026-11-20' } });   // absent: leave
  s = run(s, { t: 'addCadreAbs', abs: { cid: b.id, kind: 'nos', from: D, to: D } });             // absent: hospital
  s = run(s, { t: 'addCadreAbs', abs: { cid: c.id, kind: 'yp', from: D, to: D } });              // prevented: duty in camp
  s = run(s, { t: 'addCadreAbs', abs: { cid: d.id, kind: 'ey', from: D, to: D } });              // ΕΥ: present
  s = run(s, { t: 'addCadreAbs', abs: { cid: e.id, kind: 'ka', from: D, to: D } });
  // a duty of the cadre schedule with a column: counts like a status
  return {
    ...s,
    settings: { ...s.settings, cadreDuty: { groups: [{ id: 'g1', name: 'Ομάδα', services: [{ id: 'sv1', name: 'ΑΥ', short: 'ΑΥ', perDay: 1, h24: true, hkCol: 'yp' }] }] } as never },
    cadreDuties: [{ id: 'cd1', date: D, svc: 'sv1', cid: h.id }],
  };
}

describe('τα στελέχη της Δύναμης = οι γραμμές στελεχών της ΗΚΑΙ', () => {
  it('σύνολο και απόντες ίδια με το hkaiCounts, σε κάθε μέρα', () => {
    const s = world();
    for (const d of [D, addDays(D, 1), addDays(D, 3), addDays(D, 10)]) {
      const day = cadreDay(s, d), h = hkaiCounts(s, d), c = countOf(day.members);
      expect(c.total).toBe(h.cadreN);
      expect(sameAsHkai(day, h, s.settings.lists)).toBe(true);
      const hkKol = Object.entries(h.cadre).filter(([col]) => isKolCol(col, s.settings.lists)).reduce((a, [, m]) => a + m.length, 0);
      expect(c.kol + c.ey).toBe(hkKol);                       // the ΗΚΑΙ puts ΕΥ with the prevented; the screen shows it apart
      expect(c.present + c.kol + c.away).toBe(c.total);
    }
  });
  it('οι τιμές της μέρας: 2 κωλυόμενοι (yp, ΑΥ), 3 απόντες, 1 ΕΥ ανάμεσα στους παρόντες', () => {
    const c = countOf(cadreDay(world(), D).members);
    expect(c).toEqual({ total: 8, present: 3, kol: 2, away: 3, ey: 1 });
  });
  it('οι ομάδες είναι οι γραμμές της ΗΚΑΙ και κάθε γραμμή έχει όσα η hkaiCounts', () => {
    const s = world(), day = cadreDay(s, D), rows = groupRows(day.members, s);
    expect(rows.map((r) => r.row)).toEqual(['Ίλαρχοι', 'Ανθυπίλαρχοι-Ανθλγοι', 'Αρχιλοχίες', 'Λοχίες']);
    const cls = hkaiClassify(s, D).who.filter((w) => w.kind === 'cadre');
    for (const r of rows) expect(r.total).toBe(cls.filter((w) => w.row === r.row).length);
    expect(rows.reduce((a, r) => a + r.total, 0)).toBe(8);
    expect(countOf(day.members)).toEqual({ total: 8, present: 3, kol: 2, away: 3, ey: 1 });
  });
  it('λόγοι, φύλο και υπηρεσίες της μέρας', () => {
    const s = world(), ms = cadreDay(s, D).members;
    expect(reasonsOf(ms, 'away').map((r) => r.n)).toEqual([2, 1]);          // the two leaves, then the hospital
    expect(reasonsOf(ms, 'kol').reduce((a, r) => a + r.n, 0)).toBe(2);
    expect(sexCounts(ms)).toEqual({ men: 5, women: 2 });
    expect(dutyChips(ms)).toHaveLength(1);
    expect(dutyChips(ms)[0]).toMatch(/^ΑΥ: ΑΛΧΙΑΣ|^ΑΥ: ΛΧΙΑΣ/);
  });
  it('χωρίς φύλο σε κανέναν δεν δείχνει «Άνδρες / Γυναίκες»', () => {
    let s = fakeState(4);
    s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΑΛΦΑ', first: 'ΔΟΚΙΜΗ' } });
    expect(sexCounts(cadreDay(s, D).members)).toBeNull();
  });
  it('φίλτρα: αναζήτηση, κουμπί και φύλο· χωρίς φίλτρο επιστρέφεται ο ίδιος πίνακας', () => {
    const ms = cadreDay(world(), D).members;
    expect(filterMembers(ms, { q: '', cat: '', sex: '' })).toBe(ms);
    expect(filterMembers(ms, { q: 'βητα', cat: '', sex: '' })).toHaveLength(1);
    expect(filterMembers(ms, { q: '', cat: 'away', sex: '' })).toHaveLength(3);
    expect(filterMembers(ms, { q: '', cat: 'present', sex: '' })).toHaveLength(3);
    expect(filterMembers(ms, { q: '', cat: '', sex: 'Θ' })).toHaveLength(2);
    expect(filterMembers(ms, { q: '', cat: 'away', sex: 'Α' })).toHaveLength(1);
  });
  it('χωρίς λίστα ονομάτων: μόνο το σύνολο των Ρυθμίσεων, ίδιο με την ΗΚΑΙ', () => {
    let s = fakeState(4);
    s = { ...s, settings: { ...s.settings, cadre: { ...s.settings.cadre, Λοχίες: 3, Ίλαρχοι: 1 } } };
    const day = cadreDay(s, D);
    expect(day.named).toBe(false);
    expect(day.fixedTotal).toBe(hkaiCounts(s, D).cadreN);
    expect(sameAsHkai(day, hkaiCounts(s, D), s.settings.lists)).toBe(true);
  });
});

describe('οι τελευταίες 30 μέρες = ένα hkaiCounts την ημέρα', () => {
  it('κάθε σημείο είναι τα νούμερα της ΗΚΑΙ εκείνης της μέρας', () => {
    const s = world(), ser = cadreSeries(s, addDays(D, 6));
    expect(ser.dates).toHaveLength(30);
    expect(ser.dates[29]).toBe(addDays(D, 6));
    ser.dates.forEach((d, i) => {
      const h = hkaiCounts(s, d);
      const away = Object.entries(h.cadre).filter(([col]) => !isKolCol(col, s.settings.lists)).reduce((a, [, m]) => a + m.length, 0);
      expect(ser.away[i]).toBe(away);
      const kol = Object.entries(h.cadre).filter(([col]) => isKolCol(col, s.settings.lists) && col !== 'ey').reduce((a, [, m]) => a + m.length, 0);
      expect(ser.present[i]).toBe(h.cadreN - away - kol);
    });
    expect(ser.labels[29]).toBe('23/11');
  });
  it('η ώρα της ΗΚΑΙ γράφεται στον τίτλο', () => {
    expect(hkTimeOf(world())).toBe('08:00');
    expect(hkTimeOf({ rules: { hkTime: '09:30' } } as AppState)).toBe('09:30');
  });
});

describe('«Όλοι»', () => {
  it('ομάδες ανά λόγο με τα πρώτα 3 ονόματα και «+ n ακόμα»', () => {
    const ms = cadreDay(world(), D).members;
    const away = cadreGroups(ms, 'away');
    expect(away.map((g) => g.n)).toEqual([2, 1]);
    expect(away[0].rows.length).toBeLessThanOrEqual(ALL_ROWS);
    const present = cadreGroups(ms, 'present');
    expect(present).toHaveLength(1);
    expect(present[0].n).toBe(3);
    expect(cadreGroups(ms, '').map((g) => g.key.split(':')[0])).toEqual(['away', 'away', 'kol', 'kol']);
    const many = Array.from({ length: 5 }, (_, i) => ({ ...ms[0], c: { ...ms[0].c, id: 'q' + i } }));
    expect(cadreGroups(many.map((m) => ({ ...m, kind: 'away' as const, reason: 'Χ' })), 'away')[0].more).toBe(2);
  });
  it('η γραμμή κάτω: άθροισμα και σύγκριση με το σύνολο της ΗΚΑΙ', () => {
    const s = world(), c = countOf(cadreDay(s, D).members), h = hkaiCounts(s, D);
    const sold = { total: 142, present: 118, kol: 4, absent: 20 };
    const ok = allLine(sold, c, 142 + h.cadreN);
    expect(ok.ok).toBe(true);
    expect(ok.text).toBe('ΗΚΑΙ: 142 + 8 = 150 · Παρόντες ' + (118 + 3) + ' · Κωλυόμενοι ' + (4 + 2) + ' · Απόντες ' + (20 + 3) + ' · ίδια με τη Δύναμη ✓');
    expect(allLine(sold, c, 149).ok).toBe(false);
    expect(allLine(sold, c, null).ok).toBeNull();
  });
  it('η παράμετρος svWho: ό,τι δεν ξέρουμε είναι οι στρατιώτες', () => {
    expect([undefined, 'x', 'cadre', 'all'].map(whoOf)).toEqual(['soldiers', 'soldiers', 'cadre', 'all']);
  });
});
