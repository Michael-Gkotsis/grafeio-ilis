// Σελίδα Δύναμη (Michael, 26/10): Παρόντες + Κωλυόμενοι + Απόντες = Δύναμη σε κάθε ώρα και μέρα, ομάδες και «Γυρνά…». Μόνο ψεύτικα ονόματα.
import { describe, it, expect } from 'vitest';
import { hhmm, strengthView, type StrengthView } from '../src/shared/strengthView';
import { fillDay, kolView, strengthOf } from '../src/shared/rules';
import { kolColName, type AppState, type Status } from '../src/shared/domain';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { addDays, today } from '../src/shared/dates';
import { fakeState } from './fixtures';

let seq = 0;
const D = '2026-10-21', PREV = '2026-10-20', NEXT = '2026-10-22';
const st = (pid: number, type: Status['type'], from: string, to: string, x: Partial<Status> = {}): Status => ({ id: 'v' + ++seq, pid, type, from, to, ...x });
function seed(): AppState {
  const s = fakeState(60);
  s.statuses = [
    st(3, 'LEAVE', PREV, '2026-10-23'), st(4, 'LEAVE', PREV, D, { toTime: '12:00' }), st(6, 'NOS', PREV, NEXT), st(7, 'OUT', D, D), st(8, 'DN', D, D), st(9, 'DN', PREV, PREV),
    st(10, 'KOL', D, NEXT, { note: 'Υπηρεσία ΣΤΕΠ', minus: true, hkCol: 'yp' }), st(11, 'KOL', D, D, { note: 'Συνοδεία' }), st(12, 'KOL', D, D, { note: 'Υπηρεσία ΣΤΕΠ', minus: true, fromTime: '12:00' }),
    st(13, 'EY', D, D), st(14, 'PUN', PREV, NEXT, { kind: 'Περιορισμός' }), st(15, 'EA', D, NEXT), st(16, 'STEP', D, D)
  ];
  // P-034: with no history the fill starts at the top of the list; the men 1-16 carry the statuses, so they have history and the fill takes the others
  s.baseline = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [i + 1, { th: 1 }]));
  s.guards = fillDay(s, D).guards; s.guards = fillDay({ ...s }, NEXT).guards;
  return s;
}
const TIMES = [360, 480, 600, 1080, 1380];
const ids = (v: StrengthView) => (['present', 'kol', 'away'] as const).flatMap(c => v.cats[c].groups.flatMap(g => g.rows.map(r => r.p.id)));
const grp = (v: StrengthView, cat: 'present' | 'kol' | 'away', key: string) => v.cats[cat].groups.find(g => g.key === key)?.rows.map(r => r.p.id) || [];

describe('Δύναμη: οι τέσσερις αριθμοί', () => {
  it('Παρόντες + Κωλυόμενοι + Απόντες = Δύναμη, σε πολλές ώρες και μέρες, και συμφωνούν με strengthOf/kolView', () => {
    const s = seed();
    for (const d of [PREV, D, NEXT, '2026-10-23', '2026-10-25']) for (const at of TIMES) {
      const v = strengthView(s, d, at), c = strengthOf(s, d, at), k = kolView(s, d, at);
      expect(v.present + v.kol + v.absent).toBe(v.total);
      expect(v.total).toBe(c.total); expect(v.absent).toBe(c.absent); expect(v.kol).toBe(k.minus.length); expect(v.present).toBe(c.present - k.minus.length);
      expect(v.cats.present.n).toBe(v.present); expect(v.cats.kol.n).toBe(v.kol); expect(v.cats.away.n).toBe(v.absent);
      // κάθε άτομο σε μία μόνο ομάδα
      const all = ids(v); expect(all.length).toBe(v.total); expect(new Set(all).size).toBe(v.total);
      expect(v.line).toBe(v.present + ' + ' + v.kol + ' + ' + v.absent + ' = ' + v.total + ' · στις ' + hhmm(at));
    }
  });
  it('η ώρα μετράει: ο ΔΝ της χθες είναι απών ως τις 06:00, ο κωλυόμενος με ώρα έναρξης μετά την έναρξη', () => {
    const s = seed();
    expect(grp(strengthView(s, D, 300), 'away', 'DN')).toContain(9);
    expect(grp(strengthView(s, D, 600), 'away', 'DN')).not.toContain(9);
    expect(grp(strengthView(s, D, 600), 'kol', 'svc:ΥΠΗΡΕΣΙΑ ΣΤΕΠ')).toEqual([10]);
    expect(grp(strengthView(s, D, 780), 'kol', 'svc:ΥΠΗΡΕΣΙΑ ΣΤΕΠ').sort()).toEqual([10, 12]);
    expect(grp(strengthView(s, D, 1080), 'away', 'OUT')).toEqual([7]);
    expect(grp(strengthView(s, D, 600), 'away', 'OUT')).toEqual([]);
  });
});

describe('Δύναμη: κατηγορίες', () => {
  it('ο κωλυόμενος που αφαιρείται μετρά μόνο στους Κωλυόμενους, όχι στους Παρόντες', () => {
    const v = strengthView(seed(), D, 600);
    expect(grp(v, 'kol', 'svc:ΥΠΗΡΕΣΙΑ ΣΤΕΠ')).toEqual([10]);
    expect(v.cats.present.groups.flatMap(g => g.rows.map(r => r.p.id))).not.toContain(10);
    expect(v.cats.kol.groups.find(g => g.key === 'svc:ΥΠΗΡΕΣΙΑ ΣΤΕΠ')!.rows[0].what).toBe('Υπηρεσία ΣΤΕΠ');
  });
  it('χωρίς αφαίρεση, δική μας υπηρεσία, ΕΥ, ποινή και ιατρικά μένουν Παρόντες με δική τους υποομάδα', () => {
    const s = seed(), v = strengthView(s, D, 600);
    expect(grp(v, 'present', 'keep:svc:ΣΥΝΟΔΕΙΑ')).toEqual([11]);
    expect(grp(v, 'present', 'ey')).toEqual([13]); expect(grp(v, 'present', 'pun')).toEqual([14]);
    expect(grp(v, 'present', 'med')).toEqual([15]);   // το ΣΤΕΠ (16) είναι κωλυόμενος αυτόματα, όχι εδώ (Michael, 29/10)
    const duty = grp(v, 'present', 'duty'); expect(duty.length).toBeGreaterThan(0);
    const onDuty = new Set(Object.values(s.guards[D])); duty.forEach(id => expect(onDuty.has(id)).toBe(true));
    expect(v.cats.present.groups.find(g => g.key === 'duty')!.rows[0].what).not.toBe('');
    expect(v.cats.kol.n).toBe(2);
  });
});

describe('Δύναμη: Εισαγωγή ΣΤΕΠ (Michael, 29/10: κωλυόμενος αυτόματα)', () => {
  it('στους Κωλυόμενους, στη δική της υποομάδα, με τη στήλη της ΗΚΑΙ· όχι στους Παρόντες', () => {
    const v = strengthView(seed(), D, 600);
    expect(grp(v, 'kol', 'step')).toEqual([16]);
    const g = v.cats.kol.groups.find(x => x.key === 'step')!, r = g.rows[0];
    expect(g.label).toBe('Εισαγωγή ΣΤΕΠ'); expect(r.what).toBe('Εισαγωγή ΣΤΕΠ'); expect(r.tag).toBeUndefined();   // STEP_COL null: δεν μετρά σε στήλη της ΗΚΑΙ
    expect(v.cats.present.groups.flatMap(x => x.rows.map(y => y.p.id))).not.toContain(16);
    expect(v.cats.present.groups.find(x => x.key === 'med')!.label).toBe('Άλλα ιατρικά (ΕΑ, ΕΟ…)');
    expect(v.present + v.kol + v.absent).toBe(v.total);
  });
  it('ίδια ομάδα για όλες τις σημειώσεις· η σημείωση μπαίνει στο κείμενο της γραμμής', () => {
    const s = fakeState(30); s.statuses = [st(1, 'STEP', D, D, { note: 'ΙΑΤΡΟΣ' }), st(2, 'STEP', D, D), st(3, 'KOL', D, D, { note: 'Εισαγωγή ΣΤΕΠ', minus: true })];
    const v = strengthView(s, D, 600), g = v.cats.kol.groups;
    expect(g.map(x => [x.key, x.rows.length])).toEqual([['step', 2], ['svc:ΕΙΣΑΓΩΓΗ ΣΤΕΠ', 1]]);
    expect(g[0].rows.map(r => r.what).sort()).toEqual(['Εισαγωγή ΣΤΕΠ', 'Εισαγωγή ΣΤΕΠ · ΙΑΤΡΟΣ']);
    expect(v.kol).toBe(3); expect(v.present + v.kol + v.absent).toBe(v.total);
  });
  it('δηλωμένος κωλυόμενος με αφαίρεση + ΣΤΕΠ την ίδια μέρα: μία φορά, νικά ο κωλυόμενος', () => {
    const s = fakeState(30); s.statuses = [st(1, 'KOL', D, D, { note: 'Συνοδεία', minus: true, hkCol: 'tim' }), st(1, 'STEP', D, D)];
    const v = strengthView(s, D, 600);
    expect(v.kol).toBe(1); expect(grp(v, 'kol', 'svc:ΣΥΝΟΔΕΙΑ')).toEqual([1]); expect(grp(v, 'kol', 'step')).toEqual([]);
    expect(v.cats.kol.groups[0].rows[0].tag).toBe(kolColName('tim')); expect(v.present + v.kol + v.absent).toBe(v.total);
  });
  it('το νοσοκομείο μένει απών', () => {
    const s = fakeState(30); s.statuses = [st(1, 'NOS', D, D)];
    const v = strengthView(s, D, 600);
    expect(grp(v, 'away', 'NOS')).toEqual([1]); expect(v.kol).toBe(0);
  });
});

describe('Δύναμη: Κωλυόμενοι ανά δηλωμένη υπηρεσία', () => {
  const kolS = (specs: [number, string, Partial<Status>?][]) => {
    const s = fakeState(30); s.statuses = specs.map(([pid, note, x]) => st(pid, 'KOL', D, D, { note, minus: true, ...x })); return s;
  };
  it('ίδιο κείμενο (πεζά/κεφαλαία, τόνοι, κενά) = μία ομάδα· οι ΗΚΑΙ στήλες δεν χωρίζουν ομάδες· πρώτες οι μεγαλύτερες', () => {
    const v = strengthView(kolS([[1, 'Υπηρεσία ΣΤΕΠ'], [2, 'υπηρεσια  στεπ ', { hkCol: 'ey' }], [3, ' ΥΠΗΡΕΣΙΑ ΣΤΕΠ'], [4, 'Συνοδεία'], [5, 'Βαρδιά', { hkCol: 'tim' }], [6, 'Βαρδιά']]), D, 600);
    expect(v.cats.kol.groups.map(g => [g.label, g.rows.map(r => r.p.id).sort((a, b) => a - b)])).toEqual([['Υπηρεσία ΣΤΕΠ', [1, 2, 3]], ['Βαρδιά', [5, 6]], ['Συνοδεία', [4]]]);
    expect(v.cats.kol.n).toBe(6);
  });
  it('η στήλη της ΗΚΑΙ φαίνεται σε κάθε γραμμή (tag)· κενή περιγραφή → «Χωρίς περιγραφή»', () => {
    const v = strengthView(kolS([[1, 'Υπηρεσία ΣΤΕΠ'], [2, 'Υπηρεσία ΣΤΕΠ', { hkCol: 'ey' }], [3, '  ']]), D, 600);
    const g = v.cats.kol.groups;
    expect(g.map(x => x.label)).toEqual(['Υπηρεσία ΣΤΕΠ', 'Χωρίς περιγραφή']);
    const tags = Object.fromEntries(g.flatMap(x => x.rows).map(r => [r.p.id, r.tag]));
    expect(tags[1]).toBe('Υπηρεσία'); expect(tags[2]).toBe(kolColName('ey')); expect(tags[3]).toBe('Υπηρεσία');
  });
  it('ίδιο μέγεθος: κατά όνομα· και οι «Κωλυόμενοι (παρόντες)» χωρίζονται με τον ίδιο τρόπο', () => {
    const v = strengthView(kolS([[1, 'Ζ υπηρεσία'], [2, 'Α υπηρεσία'], [3, 'Συνοδεία', { minus: false }], [4, 'συνοδεια', { minus: false }], [5, 'Άλλο', { minus: false }]]), D, 600);
    expect(v.cats.kol.groups.map(g => g.label)).toEqual(['Α υπηρεσία', 'Ζ υπηρεσία']);
    const keep = v.cats.present.groups.filter(g => g.key.startsWith('keep:'));
    expect(keep.map(g => [g.label, g.rows.map(r => r.p.id)])).toEqual([['Κωλυόμενοι (παρόντες): Συνοδεία', [3, 4]], ['Κωλυόμενοι (παρόντες): Άλλο', [5]]]);
    expect(keep.every(g => g.rows.every(r => !r.tag))).toBe(true);
  });
});

describe('Δύναμη: «Γυρνά…»', () => {
  const ret = (v: StrengthView, key: string, id: number) => v.cats.away.groups.find(g => g.key === key)!.rows.find(r => r.p.id === id)!.ret;
  it('ΔΝ, εξοδούχος, άδεια και νοσοκομείο: μέρα, ώρα και λόγος', () => {
    const s = seed(), v = strengthView(s, D, 1080);
    expect(ret(v, 'DN', 8)).toMatch(/^Γυρνά (Πέμπτη|Τετάρτη|Δευτέρα|Τρίτη|Παρασκευή) \d\d\/\d\d \d\d:\d\d \(.+\)$/);
    expect(ret(v, 'OUT', 7)).toBe('Γυρνά Τετάρτη 21/10 22:00 (εξοδούχος την Τετάρτη)');
    expect(ret(v, 'LEAVE', 3)).toBe('Γυρνά Σάββατο 24/10 πρωί (τέλος ΚΑ)');
    expect(ret(v, 'NOS', 6)).toBe('Γυρνά Παρασκευή 23/10 πρωί (τέλος Νοσοκομείο)');
  });
  it('άδεια με ώρα επιστροφής γυρνά εκείνη την ώρα· ΔΝ της χθες γυρνά το πρωί', () => {
    const s = seed();
    expect(ret(strengthView(s, D, 300), 'LEAVE', 4)).toBe('Γυρνά Τετάρτη 21/10 12:00 (τέλος ΚΑ)');
    expect(ret(strengthView(s, D, 300), 'DN', 9)).toMatch(/^Γυρνά Τετάρτη 21\/10 06:00 /);
  });
  it('άδεια από την ώρα επιστροφής και μετά: παρών', () => {
    expect(grp(strengthView(seed(), D, 780), 'away', 'LEAVE')).toEqual([3]);
  });
});

describe('Δύναμη: δεδομένα δοκιμής της εφαρμογής (mockApi)', () => {
  it('οι τέσσερις αριθμοί αθροίζουν σε πολλές ώρες και μέρες', async () => {
    const { state } = await mockApi().boot();
    for (const i of [-2, -1, 0, 1, 3]) for (const at of TIMES) {
      const d = addDays(today(), i), v = strengthView(state, d, at), c = strengthOf(state, d, at);
      expect(v.present + v.kol + v.absent).toBe(c.total); expect(v.absent).toBe(c.absent); expect(new Set(ids(v)).size).toBe(c.total);
    }
    expect(strengthView(state, today(), 600).kol).toBeGreaterThan(0);
  });
});
