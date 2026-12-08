// biome-ignore-all format: dense test code, one line per check
// P-214: a new form follows Ρυθμίσεις; a form with its own old signatures or header is marked; one reset for all of them.
import { describe, expect, it } from 'vitest';
import type { Settings } from '../src/shared/domain';
import { FOLLOW_DEFAULT, headFor, headPickOf, TODAY } from '../src/shared/docHead';
import { defaultPick, type Report } from '../src/shared/reports';
import { firstReport } from '../src/renderer/pages/reports/model/pageState';
import { resetStale, staleAskText, staleForms, staleOf } from '../src/renderer/pages/reports/model/staleOwn';

const rep = (x: Partial<Report>): Report => ({ id: 'r1', name: 'Αγγαρεία', tpl: 't1', kind: 'people', sheet: '', head: 1, cols: [], cells: [], pick: defaultPick(), sort: 'name', day: 'today', out: 'file', ...x });
const sig = (name: string) => ({ art: 'Ο', title: 'ΙΛΧΟΣ', name });
const heads = [{ id: 'h1', name: 'Παλιά', z: {} }, { id: 'h2', name: 'Νέα', z: {} }];
const st = { sigs: { reports: [sig('ΝΕΟΣ')] }, heads, headUse: { reports: { on: ['today', 'h1', 'h2'], def: 'h2' } } } as unknown as Settings;

describe('P-214: ένα νέο έντυπο ακολουθεί τις Ρυθμίσεις', () => {
  it('δεν κρατά αντίγραφο της επικεφαλίδας ούτε των υπογραφών', () => {
    const r = firstReport();
    expect(r.hdId).toBe(FOLLOW_DEFAULT);
    expect(r.sigs).toBeUndefined();
  });
  it('ένα έντυπο που αλλάζει μένει ως έχει', () => {
    expect(firstReport(rep({ hdId: 'h1' })).hdId).toBe('h1');
  });
});

describe('P-214: «παλιά υπογραφή» και «παλιά επικεφαλίδα»', () => {
  it('χωρίς δικά του δεν έχει σήμα', () => {
    expect(staleOf(rep({}), st)).toEqual({ sigs: false, head: false });
  });
  it('δικές του υπογραφές ίδιες με των Ρυθμίσεων δεν είναι παλιές· διαφορετικές είναι', () => {
    expect(staleOf(rep({ sigs: [sig('ΝΕΟΣ')] }), st).sigs).toBe(false);
    expect(staleOf(rep({ sigs: [sig('ΠΑΛΙΟΣ')] }), st).sigs).toBe(true);
  });
  it('δική του επικεφαλίδα ίδια με την τωρινή (★) δεν είναι παλιά· άλλη είναι', () => {
    expect(staleOf(rep({ hdId: 'h2' }), st).head).toBe(false);
    expect(staleOf(rep({ hdId: 'h1' }), st).head).toBe(true);
  });
  it('η λίστα κρατά μόνο όσα έχουν σήμα, με τη σειρά τους', () => {
    const a = rep({ id: 'a', sigs: [sig('ΠΑΛΙΟΣ')] }), b = rep({ id: 'b' }), c = rep({ id: 'c', hdId: 'h1' });
    expect(staleForms([a, b, c], st).map((x) => x.id)).toEqual(['a', 'c']);
  });
  it('η ερώτηση γράφει τι είναι παλιό σε κάθε έντυπο', () => {
    const a = rep({ id: 'a', name: 'Α', sigs: [sig('ΠΑΛΙΟΣ')], hdId: 'h1' });
    expect(staleAskText([a], st)).toEqual(['«Α»: παλιά υπογραφή, παλιά επικεφαλίδα']);
  });
});

describe('P-214: «Βάλε σε όλα τα τωρινά»', () => {
  it('βγάζει δικές τους υπογραφές και επικεφαλίδα μόνο από τα έντυπα της λίστας', () => {
    const a = rep({ id: 'a', sigs: [sig('ΠΑΛΙΟΣ')], hdId: 'h1', layout: undefined }), b = rep({ id: 'b', hdId: 'h1', sigs: [sig('ΕΠΙΤΗΔΕΣ')] });
    const out = resetStale([a, b], new Set(['a']));
    expect(out[0].sigs).toBeUndefined();
    expect(out[0].hdId).toBe(FOLLOW_DEFAULT);
    expect(out[1]).toBe(b);
  });
});

describe('P-214 follow-up: «ακολούθα την ★ επικεφαλίδα»', () => {
  const z = (t: string) => [[{ k: 'text', t }], [], []];
  const real = { sigs: {}, unit: [], heads: [{ id: 'h1', name: 'Α', z: z('A') }, { id: 'h2', name: 'Β', z: z('B') }], headUse: { reports: { on: ['today', 'h1', 'h2'], def: 'h2' } } } as unknown as Settings;
  it('η τιμή λύνεται στην τωρινή ★ και ακολουθεί την αλλαγή της', () => {
    expect(headFor(real, 'reports', FOLLOW_DEFAULT)?.id).toBe('h2');
    const later = { ...real, headUse: { reports: { on: ['today', 'h1', 'h2'], def: 'h1' } } } as unknown as Settings;
    expect(headFor(later, 'reports', FOLLOW_DEFAULT)?.id).toBe('h1');
  });
  it('χωρίς ★ (μόνο «Όπως σήμερα») δίνει το ίδιο με το «Όπως σήμερα»', () => {
    expect(headFor({ unit: [], heads: real.heads } as unknown as Settings, 'reports', FOLLOW_DEFAULT)).toBeNull();
  });
  it('χωρίς hdId μένει «Όπως σήμερα», όπως πριν', () => {
    expect(headFor(real, 'reports', TODAY)).toBeNull();
  });
  it('το πάνελ επιλογής δείχνει την ★ ως προεπιλογή', () => {
    expect(headPickOf(real, 'reports', FOLLOW_DEFAULT).def).toBe('h2');
    expect(headPickOf(real, 'reports', undefined).def).toBe(TODAY);
  });
  it('δεν είναι ποτέ «παλιά επικεφαλίδα»', () => {
    expect(staleOf(rep({ hdId: FOLLOW_DEFAULT }), real).head).toBe(false);
  });
});
