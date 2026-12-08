// PR 1.2: the roster import never deletes a person, never makes a second person from the sheet «ΕΚΤΟΣ ΔΥΝΑΜΗΣ»,
// empties the seats of the men it puts out, names the men, and warns about a file that is not a roster.
import { describe, expect, it } from 'vitest';
import { apply, importNames, listNames, type Ctx } from '../src/shared/commands';
import { OUT_NOTE, type AppState } from '../src/shared/domain';
import { parseRoster, type RawSheet } from '../src/shared/roster';
import { fakeState } from './fixtures';

const TODAY = '2026-12-08';
const ctx: Ctx = { today: TODAY, newId: () => 'x' };
const HEAD = ['ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΠΑΤΡΩΝΥΜΟ', 'ΑΣΜ'];
const people = (s: AppState, ids: number[]) =>
  ids.map((id) => {
    const p = s.people.find((x) => x.id === id)!;
    return [p.rank, p.last, p.first, p.father, p.asm];
  });
const imp = (s: AppState, rows: ReturnType<typeof parseRoster>['rows'], deact: boolean) =>
  apply(s, { t: 'importPeople', rows, source: 'dyn.xlsx', deactivateMissing: deact }, ctx).state;

describe('η εισαγωγή δεν σβήνει κανέναν (P-244)', () => {
  const s0 = fakeState(6);
  const file = (ids: number[]): RawSheet[] => [{ name: 'ΣΥΝΟΛΙΚΟ', rows: [HEAD, ...people(s0, ids)] }];
  it('όποιος λείπει από το αρχείο, χωρίς ιστορικό: δεν σβήνεται, ούτε με το κουτί', () => {
    const rows = parseRoster(file([1, 2, 3])).rows;
    const s = imp(s0, rows, true);
    expect(s.people.length).toBe(6);
    const gone = s.people.find((p) => p.id === 5)!;
    expect(gone.active).toBe(false);
    expect(gone.notes.startsWith(OUT_NOTE + ': Δεν είναι στο αρχείο dyn.xlsx')).toBe(true);
    expect(gone.outOn).toBe(TODAY);
  });
  it('χωρίς το κουτί μένουν σε δύναμη', () => {
    const s = imp(s0, parseRoster(file([1, 2, 3])).rows, false);
    expect(s.people.filter((p) => p.active).length).toBe(6);
  });
  it('βγαίνουν από τις θέσεις τους από σήμερα· οι περασμένες μέρες μένουν', () => {
    const s1: AppState = { ...s0, guards: { '2026-12-07': { a: 5 }, [TODAY]: { a: 5, b: 1 }, '2026-12-09': { a: 5 } } };
    const s = imp(s1, parseRoster(file([1, 2, 3])).rows, true);
    expect(s.guards['2026-12-07'].a).toBe(5);
    expect(s.guards[TODAY].a ?? null).toBeNull();
    expect(s.guards[TODAY].b).toBe(1);
    expect(s.guards['2026-12-09'].a ?? null).toBeNull();
  });
  it('τα ονόματα: όσοι λείπουν, με 10 και «και N ακόμα»', () => {
    const n = importNames(s0, parseRoster(file([1])).rows, 'f.xlsx', TODAY);
    expect(n.missingNames.length).toBe(5);
    expect(listNames(Array.from({ length: 13 }, (_, i) => 'Α' + i))).toMatch(/ και 3 ακόμα$/);
  });
  it('οι θέσεις που αδειάζουν μετριούνται', () => {
    const s1: AppState = { ...s0, guards: { [TODAY]: { a: 5, b: 6 } } };
    expect(importNames(s1, parseRoster(file([1, 2, 3, 4])).rows, 'f.xlsx', TODAY).seatsMissing).toBe(2);
  });
});

describe('φύλλο ΕΚΤΟΣ ΔΥΝΑΜΗΣ χωρίς ΑΣΜ (P-240)', () => {
  const s0 = fakeState(6);
  const out = (rows: string[][]): RawSheet => ({
    name: 'ΕΚΤΟΣ ΔΥΝΑΜΗΣ',
    rows: [['ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΠΑΡΑΤΗΡΗΣΕΙΣ'], ...rows],
  });
  const main: RawSheet = { name: 'ΣΥΝΟΛΙΚΟ', rows: [HEAD, ...people(s0, [1, 2, 3, 4, 5, 6])] };
  it('ο άνθρωπος βρίσκεται με βαθμό + επώνυμο + όνομα και βγαίνει· δεν γίνεται νέος', () => {
    const p = s0.people[1];
    const r = parseRoster([main, out([[p.rank, p.last, p.first, 'ΑΝΑΒΟΛΗ']])]);
    expect(r.rows.length).toBe(6);
    const s = imp(s0, r.rows, false);
    expect(s.people.length).toBe(6);
    expect(s.people.find((x) => x.id === p.id)).toMatchObject({ active: false, notes: OUT_NOTE + ': ΑΝΑΒΟΛΗ' });
  });
  it('άνθρωπος που δεν υπάρχει πουθενά: «Δεν ταιριάζουν», όχι νέο άτομο', () => {
    const r = parseRoster([main, out([['ΣΤΡ', 'ΑΓΝΩΣΤΟΣ', 'ΞΕΝΟΣ', 'ΑΝΑΒΟΛΗ']])]);
    const s = imp(s0, r.rows, false);
    expect(s.people.length).toBe(6);
    expect(importNames(s0, r.rows, 'f.xlsx', TODAY).unmatched.length).toBe(1);
  });
  it('άνθρωπος μόνο στην εφαρμογή (το αρχείο έχει μόνο το φύλλο ΕΚΤΟΣ): βγαίνει με τις θέσεις του', () => {
    const p = s0.people[2];
    const s1: AppState = { ...s0, guards: { [TODAY]: { a: p.id } } };
    const r = parseRoster([
      { name: 'ΣΥΝΟΛΙΚΟ', rows: [HEAD, ...people(s0, [1, 2])] },
      out([[p.rank, p.last, p.first, 'ΑΔΕΙΑ']]),
    ]);
    const s = imp(s1, r.rows, false);
    expect(s.people.length).toBe(6);
    expect(s.people.find((x) => x.id === p.id)!.active).toBe(false);
    expect(s.guards[TODAY].a ?? null).toBeNull();
  });
});

describe('αρχείο που δεν είναι Δυναμολόγιο (P-002)', () => {
  it('χωρίς φύλλο με Επώνυμο και Όνομα: κόκκινη γραμμή «Δεν μοιάζει με Δυναμολόγιο»', () => {
    const r = parseRoster([
      {
        name: 'Φύλλο1',
        rows: [
          ['ΟΠΛΟ', 'ΑΡΙΘΜΟΣ'],
          ['G3', '123'],
        ],
      },
    ]);
    expect(r.rows.length).toBe(0);
    expect(r.warnings[0]).toMatch(/^Δεν μοιάζει με Δυναμολόγιο/);
  });
});

describe('IBAN, ΑΜΚΑ, ΑΦΜ που δεν στέκουν (P-162)', () => {
  it('ονομάζει τις γραμμές', () => {
    const rows = [
      ['ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΑΣΜ', 'IBAN', 'ΑΜΚΑ', 'ΑΦΜ'],
      ['ΠΑΠΑΣ', 'ΝΙΚΟΣ', '1001', 'GR1601101250000000012300695', '12345678901', '123456789'],
      ['ΓΕΩΡΓΙΟΥ', 'ΠΕΤΡΟΣ', '1002', 'GR160110125000000001230069', '123456789', '1234567'],
    ];
    const w = parseRoster([{ name: 'ΣΥΝΟΛΙΚΟ', rows }]).warnings.join('\n');
    expect(w).toMatch(/IBAN που δεν έχει 27 χαρακτήρες: ΓΕΩΡΓΙΟΥ ΠΕΤΡΟΣ/);
    expect(w).toMatch(/ΑΜΚΑ που δεν έχει 11 ψηφία: ΓΕΩΡΓΙΟΥ ΠΕΤΡΟΣ/);
    expect(w).toMatch(/ΑΦΜ που δεν έχει 9 ψηφία: ΓΕΩΡΓΙΟΥ ΠΕΤΡΟΣ/);
    expect(w).not.toMatch(/ΠΑΠΑΣ/);
  });
});
