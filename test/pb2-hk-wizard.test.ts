// biome-ignore-all format: dense test code, one line per check
// PB.2a (mockups A11-A15): the pure rules of the «Οδηγός ΗΚΑΙ»: steps, words for ΗΚΑΙ and ΗΚΑΛ, the check box and the two patches.
import { describe, expect, it } from 'vitest';
import { emptyState } from '../src/core/model/state';
import { leavesClosedText } from '../src/core/hkai/hkaiText';
import { hkwizStart } from '../src/renderer/pages/hkai/ui/HkWizardHost';
import {
  WIZ_LAST, WIZ_STEPS, kindPatch, noColText, ownFileBinding, paperFolder, wizardAllGood, wizardChecks, wizardKinds, wizardQuestion, wizardSheet, wizardTitle,
} from '../src/renderer/pages/hkai/model/wizard';

const h = { total: 111, apo: 19, avail: 92 };
const base = { state: emptyState(), h, noCol: [] as { kind: string }[], hk: 'ΗΚΑΙ', leavesClosed: 0, warnings: [] as string[] };

describe('τα βήματα και οι λέξεις', () => {
  it('πέντε βήματα με τη σειρά των σχεδίων· το τελευταίο είναι η δοκιμή', () => {
    expect(WIZ_STEPS.map((s) => s.label)).toEqual(['Χαρτί', 'Γραμμές και στήλες', 'Κεφαλίδα και υπογραφές', 'Πίσω σελίδα', 'Δοκιμή']);
    expect(WIZ_LAST).toBe(4);
  });
  it('οι τίτλοι ακολουθούν ΗΚΑΙ ή ΗΚΑΛ', () => {
    expect(wizardTitle(0, 'ΗΚΑΙ')).toBe('Οδηγός ΗΚΑΙ · Βήμα 1 από 5');
    expect(wizardTitle(2, 'ΗΚΑΛ')).toBe('Οδηγός ΗΚΑΛ · Βήμα 3 από 5');
    expect(wizardQuestion('test', 'ΗΚΑΛ')).toBe('Η ΗΚΑΛ της μέρας');
    expect(wizardQuestion('paper', 'ΗΚΑΙ')).toBe('Ποιο χαρτί βγάζεις κάθε μέρα;');
  });
  it('ΗΚΑΙ (Ίλη), ΗΚΑΛ (Λόχος) και ΗΚΑΠ (Πυροβολαρχία, PB.2b)', () => {
    const k = wizardKinds();
    expect(k.map((x) => x.report)).toEqual(['ΗΚΑΙ', 'ΗΚΑΛ', 'ΗΚΑΠ']);
    expect(k.map((x) => x.id)).toEqual(['ili', 'lochos', 'pyr']);
  });
  it('η προεπισκόπηση δείχνει την πίσω σελίδα μόνο στο βήμα 4 και τις δύο στη δοκιμή', () => {
    expect(WIZ_STEPS.map((s) => wizardSheet(s.id))).toEqual([0, 0, 0, 1, undefined]);
  });
  it('η παράμετρος hkwiz διαλέγει το βήμα (1-5), αλλιώς το πρώτο', () => {
    expect([hkwizStart('1'), hkwizStart('5'), hkwizStart('3'), hkwizStart('x'), hkwizStart('9'), hkwizStart(undefined)]).toEqual([0, 4, 2, 0, 0, 0]);
  });
});

describe('το κουτί ελέγχου του βήματος 5', () => {
  it('όταν όλα βγαίνουν: μία γραμμή «Μετρήθηκαν όλοι» και τίποτα άλλο', () => {
    const c = wizardChecks(base);
    expect(c).toEqual([{ tone: 'ok', text: 'Μετρήθηκαν όλοι: 111 άτομα, 92 διαθέσιμοι.' }]);
    expect(wizardAllGood(c)).toBe(true);
  });
  it('άνθρωποι χωρίς στήλη → βήμα 2· άδεια με κλειστό «3. Άδειες» → βήμα 4', () => {
    const gap = '2 απόντες με κατάσταση «ΣΧΟΛ» δεν έχουν στήλη: μετρούν μόνο στη δύναμη της ΗΚΑΙ.';
    expect(noColText([{ kind: 'ΣΧΟΛ' }, { kind: 'ΣΧΟΛ' }], 'ΗΚΑΙ')).toBe(gap);
    expect(noColText([{ kind: 'ΣΧΟΛ' }], 'ΗΚΑΛ')).toBe('1 απών με κατάσταση «ΣΧΟΛ» δεν έχει στήλη: μετρά μόνο στη δύναμη της ΗΚΑΛ.');
    expect(noColText([], 'ΗΚΑΙ')).toBe('');
    const c = wizardChecks({ ...base, noCol: [{ kind: 'ΣΧΟΛ' }, { kind: 'ΣΧΟΛ' }], leavesClosed: 1 });
    expect(c.find((x) => x.text === gap)?.step).toBe(1);
    expect(c.find((x) => x.text === leavesClosedText(1))?.step).toBe(3);
    expect(wizardAllGood(c)).toBe(false);
  });
  it('οι αριθμοί που δεν βγαίνουν είναι «bad» και στέλνουν στο βήμα 2', () => {
    const c = wizardChecks({ ...base, h: { total: 10, apo: 3, avail: 9 } });
    expect(c[0]).toMatchObject({ tone: 'bad', step: 1 });
  });
  it('οι προειδοποιήσεις του αρχείου: χωρίς διπλά· στο βήμα 1 όταν χρησιμοποιείται το Excel της μονάδας, αλλιώς στο 2', () => {
    const w = [leavesClosedText(1), 'Το έντυπο έχει 3 παλιά κελιά.'];
    const app = wizardChecks({ ...base, leavesClosed: 1, warnings: w });
    expect(app.filter((x) => x.text === leavesClosedText(1))).toHaveLength(1);
    expect(app.find((x) => x.text.startsWith('Το έντυπο'))?.step).toBe(1);
    const st = emptyState(); st.settings.forms = { hkai: { file: 'C:\\x\\hkai.xlsx' } };
    expect(wizardChecks({ ...base, state: st, warnings: w }).find((x) => x.text.startsWith('Το έντυπο'))?.step).toBe(0);
  });
});

describe('οι δύο αλλαγές που γράφει ο οδηγός όπως οι κάρτες', () => {
  it('kindPatch: Ίλη → Λόχος αλλάζει τον τύπο, την κεφαλίδα και τις 2 γραμμές της ΗΚΑΙ', () => {
    const s = emptyState().settings;
    s.unit = ['528 ΤΑΓΜΑ', '2η ΙΛΗ', ''];
    s.unitName = '2ας ΙΛΗΣ';
    s.hkai = { head: ['528 ΤΑΓΜΑ', '2η ΙΛΗ'] };
    const { patch, text } = kindPatch(s, 'lochos');
    expect(patch.unitKind).toBe('lochos');
    expect(patch.unit?.[1]).toBe('2ος ΛΟΧΟΣ');
    expect(patch.hkai?.head?.[1]).toBe('2ος ΛΟΧΟΣ');
    expect(patch.unitSaved).toBe(true);
    expect(text).toContain('Λόχος');
  });
  it('kindPatch: χωρίς κεφαλίδα ΗΚΑΙ δεν βάζει κεφαλίδα', () => {
    const s = emptyState().settings;
    expect(kindPatch(s, 'ili').patch.hkai?.head).toBeUndefined();
  });
  it('ownFileBinding: ο φάκελος μένει· οι αλλαγές κελιών μένουν μόνο για το ίδιο αρχείο', () => {
    const info = { ok: true as const, file: 'C:\\a.xlsx', custom: true, sheets: ['Α', 'Β'], sheet: 'Α', sheet2: 'Β' };
    const cur = { file: 'C:\\a.xlsx', dir: 'D:\\out', cells: { title: 'B2' } };
    expect(ownFileBinding(info, cur)).toMatchObject({ file: 'C:\\a.xlsx', sheet: 'Α', sheet2: 'Β', dir: 'D:\\out', cells: { title: 'B2' } });
    expect(ownFileBinding(info, { ...cur, file: 'C:\\old.xlsx' }).cells).toBeUndefined();
  });
  it('paperFolder: ο φάκελος της φόρμας, αλλιώς ο γενικός, αλλιώς ο προεπιλεγμένος', () => {
    expect(paperFolder({ forms: { hkai: { dir: 'X' } }, outputDir: 'Y' }, 'Z')).toBe('X');
    expect(paperFolder({ outputDir: 'Y' }, 'Z')).toBe('Y');
    expect(paperFolder({ outputDir: '' }, 'Z')).toBe('Z');
  });
});
