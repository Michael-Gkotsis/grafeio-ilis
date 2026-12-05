// biome-ignore-all format: dense test code, one line per check
// Έντυπα redesign, step B (plan `designs/entypa-ux-2026-12-05/sxedio.md`, section 5): the words of the new list (a form
// in one sentence, when it last came out, a file, a row of the «Ιστορικό»), the tab the route asks for, and the state of
// each paper of the day. Only made-up names.
import { describe, expect, it } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { defaultPick, type RepTpl, type Report } from '../src/shared/reports';
import { postsOn } from '../src/shared/rules';
import { dayBanner, dayPapers } from '../src/renderer/pages/reports/model/dayPapers';
import { formWords, histSay, histWhen, lastWords, tabOf, tplWords } from '../src/renderer/pages/reports/model/listView';
import { fakeState } from './fixtures';

const D = '2026-12-05', D1 = '2026-12-06';
let seq = 0;
const ctx: Ctx = { today: D, newId: () => 'l' + ++seq };
const rep = (x: Partial<Report>): Report => ({ id: 'r1', name: 'Αγγαρεία', tpl: 't1', kind: 'people', sheet: '', head: 1, cols: [{ c: 1, f: 'name' }] as Report['cols'], cells: [], pick: defaultPick(), sort: 'name', day: 'today', out: 'file', ...x });
const built: RepTpl = { id: 't1', name: 'Αγγαρεία', file: 'aggareia.xlsx', built: { cols: [] } as unknown as RepTpl['built'] };
const own: RepTpl = { id: 't2', name: 'ΚΑΤΑΣΤΑΣΗ ΒΟΛΗΣ', file: 'voli.xlsx' };
const S = fakeState(12);

describe('Έντυπα, η λίστα: ποια καρτέλα ανοίγει', () => {
  it('χωρίς παράμετρο ανοίγει η πρώτη, «Τα χαρτιά της μέρας»· οι δύο παλιές τιμές ανοίγουν τις καρτέλες τους', () => {
    expect(tabOf(undefined)).toBe('day');
    expect(tabOf('ready')).toBe('ready');
    expect(tabOf('tpls')).toBe('tpls');
    expect(tabOf('κάτι άλλο')).toBe('day');
  });
});

describe('Έντυπα, η λίστα: ένα έντυπο με λόγια', () => {
  it('ποιοι μπαίνουν και πού βγαίνει', () => {
    expect(formWords(rep({}), S, [built])).toBe('Όλοι οι στρατιώτες · νέο αρχείο Excel');
    expect(formWords(rep({ out: 'print', day: 'tomorrow' }), S, [built])).toBe('Όλοι οι στρατιώτες · μόνο εκτύπωση · για αύριο');
    expect(formWords(rep({ day: 'ask' }), S, [built])).toBe('Όλοι οι στρατιώτες · νέο αρχείο Excel · ρωτά τη μέρα');
  });
  it('ένα έντυπο σε δικό σου Excel λέει το αρχείο· όταν το αρχείο λείπει το λέει', () => {
    expect(formWords(rep({ tpl: 't2' }), S, [built, own])).toBe('Όλοι οι στρατιώτες · στο Excel «ΚΑΤΑΣΤΑΣΗ ΒΟΛΗΣ» · νέο αρχείο Excel');
    expect(formWords(rep({ tpl: 'gone' }), S, [built])).toContain('το Excel του δεν υπάρχει πια');
  });
  it('φύλλο σε άλλο αρχείο, οι άλλοι πίνακες και «Τα χαρτιά της μέρας»', () => {
    const sheet = formWords(rep({ out: 'sheet', target: { sheet: 'αγγαρεια', to: 'people' } }), S, [built]);
    expect(sheet).toBe('Όλοι οι στρατιώτες · φύλλο ΑΓΓΑΡΕΙΑ στο Δυναμολόγιο');
    const more = formWords(rep({ more: [{ kind: 'cadre', title: 'ΣΤΕΛΕΧΗ' }] as Report['more'] }), S, [built]);
    expect(more).toBe('Όλοι οι στρατιώτες, 1 πίνακας ακόμα: ΣΤΕΛΕΧΗ · νέο αρχείο Excel');
    expect(formWords(rep({ daily: true }), S, [built])).toContain('βγαίνει και από «Τα χαρτιά της μέρας»');
    // a form that asks (a random draw) is never one of the papers of the day, so the row does not say it
    expect(formWords(rep({ daily: true, pick: defaultPick('random') }), S, [built])).not.toContain('Τα χαρτιά της μέρας');
  });
});

describe('Έντυπα, η λίστα: πότε βγήκε τελευταία φορά', () => {
  it('σήμερα, χθες, παλιότερα, ποτέ', () => {
    expect(lastWords('2026-12-05 08:10', D)).toBe('Βγήκε τελευταία φορά σήμερα 08:10');
    expect(lastWords('2026-12-04 09:12', D)).toBe('Βγήκε τελευταία φορά χθες 04/12 09:12');
    expect(lastWords('2026-11-28 07:55', D)).toBe('Βγήκε τελευταία φορά στις 28/11 07:55');
    expect(lastWords(undefined, D)).toBe('Δεν έχει βγει ακόμα');
  });
});

describe('Έντυπα, η λίστα: ένα αρχείο και μια γραμμή του Ιστορικού', () => {
  it('το αρχείο λέει από πού ήρθε και ποια έντυπα το χρησιμοποιούν', () => {
    expect(tplWords(own, [])).toBe('Το έφερες εσύ · δεν το χρησιμοποιεί ακόμα κανένα έντυπο');
    expect(tplWords(own, [rep({ name: 'Βολή' })])).toBe('Το έφερες εσύ · το χρησιμοποιεί το έντυπο «Βολή»');
    expect(tplWords(built, [rep({ name: 'Α' }), rep({ name: 'Β' })])).toBe('Το έφτιαξε η εφαρμογή για ένα έντυπό σου · το χρησιμοποιούν 2 έντυπα: Α, Β');
  });
  it('το Ιστορικό λέει τη μέρα με το όνομά της, πόσοι, για ποια μέρα και το αρχείο', () => {
    expect(histWhen('2026-11-28 09:12')).toBe('Σάββατο 28/11 · 09:12');
    const h = { at: '2026-11-28 09:12', date: '2026-11-28', ids: [1, 2], n: 20, file: 'C:\\Έγγραφα\\ΒΟΛΗ 28-11.xlsx', exists: true };
    expect(histSay(h, { kind: 'people' })).toBe('20 άτομα · για 28/11 · αρχείο «ΒΟΛΗ 28-11.xlsx»');
    expect(histSay({ ...h, sheets: ['ΒΟΛΗ'], exists: false }, { kind: 'cadre' })).toBe('20 στελέχη · για 28/11 · αρχείο «ΒΟΛΗ 28-11.xlsx» · φύλλο ΒΟΛΗ · το αρχείο δεν υπάρχει πια');
  });
});

describe('Έντυπα › «Τα χαρτιά της μέρας»: η κατάσταση κάθε χαρτιού', () => {
  const noHd = (s: AppState): AppState => ({ ...s, hd: { [D1]: { aydm: 'Α', dn: 'Β', ilxos: 'Γ', ax: [[], [], [], [], []], op: [[], [], [], [], []], t2: '', t3: '' } } });
  it('οι γραμμές με τη σειρά της μέρας: ΦΡΟΥΡΑ αύριο, ΗΚΑΙ σήμερα, Ημερήσια Διαταγή αύριο, Εξοδούχοι σήμερα', () => {
    const rows = dayPapers(S, D, D1);
    expect(rows.map(x => x.key)).toEqual(['froura', 'hkai', 'hd', 'outs']);
    expect(rows[0].title).toBe('ΦΡΟΥΡΑ, για αύριο 06/12');
    expect(rows[1].title).toBe('ΗΚΑΙ, για σήμερα 05/12');
    expect(rows.map(x => x.go?.[0])).toEqual(['guard', 'hkai', 'hd', 'outs']);
    expect(rows[0].go?.[1]).toEqual({ guardDate: D1 });
    expect(rows.map(x => x.btn)).toEqual(['Άνοιξε τις Υπηρεσίες', 'Άνοιξε την ΗΚΑΙ', 'Άνοιξε την Ημερήσια Διαταγή', 'Άνοιξε τους Εξοδούχους']);
  });
  it('η ΦΡΟΥΡΑ λέει τις κενές θέσεις· γεμάτη, δεν τις λέει', () => {
    const empty = dayPapers(S, D, D1)[0];
    expect(empty.tone).toBe('warn'); expect(empty.badge).toBe('Καμία υπηρεσία ακόμα'); expect(empty.want).toBe('ΦΡΟΥΡΑ: καμία υπηρεσία ακόμα.');
    const seats = postsOn(S.settings, D1);
    const one: AppState = { ...S, guards: { ...S.guards, [D1]: Object.fromEntries(seats.slice(1).map((x, i) => [x.k, S.people[i % S.people.length].id])) } };
    expect(dayPapers(one, D, D1)[0].badge).toBe('1 κενή θέση');
    const filled = apply(fakeState(60), { t: 'autofill', date: D1 }, ctx).state;
    const left = postsOn(filled.settings, D1).filter(x => !filled.guards[D1]?.[x.k]).length;
    const row = dayPapers(filled, D, D1)[0];
    if (left) expect(row.badge).toBe(left === 1 ? '1 κενή θέση' : left + ' κενές θέσεις'); else expect(row.badge).not.toMatch(/κεν/);
  });
  it('η Ημερήσια Διαταγή λέει ποια πεδία λείπουν· γραμμένη, είναι έτοιμη', () => {
    const hd = dayPapers(S, D, D1).find(x => x.key === 'hd')!;
    expect(hd.tone).toBe('warn'); expect(hd.badge).toMatch(/^Λείπ(ει: |ουν \d πεδία)/);
    const done = dayPapers(noHd(S), D, D1).find(x => x.key === 'hd')!;
    expect(done.tone).toBe('ok'); expect(done.badge).toBe('Έτοιμο'); expect(done.want).toBeUndefined();
  });
  it('ένα δικό σου έντυπο της μέρας έχει δική του γραμμή με «Βγάλε»· χωρίς το Excel του δεν μπορεί να βγει', () => {
    const mine = rep({ id: 'r9', name: 'Παρουσιολόγιο', daily: true });
    const withRep: AppState = { ...S, settings: { ...S.settings, reports: [mine, rep({ id: 'r8', name: 'Όχι της μέρας' })], reportTpls: [built] } };
    const row = dayPapers(withRep, D, D1).find(x => x.key === 'rep:r9')!;
    expect(row.title).toBe('Παρουσιολόγιο'); expect(row.btn).toBe('Βγάλε'); expect(row.rep?.id).toBe('r9'); expect(row.tone).toBe('ok');
    expect(dayPapers(withRep, D, D1).some(x => x.key === 'rep:r8')).toBe(false);
    const noTpl: AppState = { ...withRep, settings: { ...withRep.settings, reportTpls: [] } };
    const bad = dayPapers(noTpl, D, D1).find(x => x.key === 'rep:r9')!;
    expect(bad.tone).toBe('bad'); expect(bad.badge).toBe('Δεν μπορεί να βγει');
  });
  it('η μπάρα λέει πόσα χαρτιά θέλουν κάτι και ποια· όταν όλα είναι έτοιμα το λέει', () => {
    const rows = dayPapers(S, D, D1);
    const wants = rows.filter(x => x.tone !== 'ok');
    const b = dayBanner(rows);
    expect(b.tone).toBe('warn');
    expect(b.title).toBe(wants.length + ' από τα 4 χαρτιά της μέρας ' + (wants.length === 1 ? 'θέλει' : 'θέλουν') + ' κάτι από εσένα.');
    expect(b.sub).toContain('ΦΡΟΥΡΑ: καμία υπηρεσία ακόμα.');
    expect(b.btn).toBe('Βγάλε όσα είναι έτοιμα…');
    const ok = dayBanner(rows.map(x => ({ ...x, tone: 'ok' as const, want: undefined })));
    expect(ok.tone).toBe('ok'); expect(ok.title).toBe('Και τα 4 χαρτιά της μέρας είναι έτοιμα.'); expect(ok.btn).toBe('Βγάλε τα όλα μαζί…');
  });
});
