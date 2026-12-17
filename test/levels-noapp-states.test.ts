// biome-ignore-all format: dense test code, one line per check
// Gap B3: state words of the list, grammar of the list check, the title words, and the own office in the ΑΣΜ check.
import { describe, expect, it } from 'vitest';
import { HK_A, HK_K } from '../src/core/people/hkRows';
import { asmClashes, listCheck, readListRows, stateWord, type ListRow, type ListState } from '../src/core/org';
import { EXTRA_STATE_WORDS, stateFromWord } from '../src/core/org/xlListStates';
import { listPeople, listState } from '../src/core/org/listState';
import { upperOrd } from '../src/core/lib/text';
import { emptyState } from '../src/core/model/state';
import { clashRows, fixNote, isDirect, seeId, OWN_FIX } from '../src/renderer/pages/exchange/model/clashes';
import { fakePeople } from './fixtures';

const TODAY = '2026-12-17';
const one = (word: string) => readListRows([['1', 'ΣΤΡ', 'Παπας', 'Γιαννης', word]], TODAY);

describe('state words', () => {
  it('maps the common words, without case or accents, to a state', () => {
    for (const w of ['άδεια', 'ΑΔ.', 'Αναρρωτική', 'νοσοκομείο', 'Απόσπαση', 'φυλακή', 'λιποταξία', 'απών']) expect(stateFromWord(w), w).toBe('a');
    for (const w of ['Υπηρεσία', 'σκοπιά', 'ΣΤΕΠ', 'ΕΥ', 'έξοδος', 'ιατρείο', 'κωλυόμενος']) expect(stateFromWord(w), w).toBe('k');
    for (const w of ['παρών', 'ΠΑΡΟΝ', 'παρόντας']) expect(stateFromWord(w), w).toBe('p');
  });
  it('follows the app: every name of a ΗΚΑΙ column is known (kol = k, absent = a)', () => {
    for (const [k, s, l] of HK_K) if (k !== 'bl') for (const w of [s, l]) expect(stateFromWord(w), w).toBe(EXTRA_STATE_WORDS.p.includes(w.toUpperCase()) ? 'p' : 'k');
    for (const [, s, l] of HK_A) for (const w of [s, l]) expect(stateFromWord(w), w).toBe('a');
  });
  it('an unknown word gives state u, a clear line and no state in the Δυναμολόγιο', () => {
    const r = one('ΧΧΧ');
    expect(r.rows[0].state).toBe('u');
    expect(r.problems).toEqual(['Γραμμή 4 (ΠΑΠΑΣ ΓΙΑΝΝΗΣ): η κατάσταση «ΧΧΧ» δεν είναι γνωστή. Μπήκε χωρίς κατάσταση.']);
    expect(stateWord('u')).toBe('');
    expect(listState(emptyState().settings, r.rows).statuses ?? []).toHaveLength(0);
    expect(one('άδεια')).toMatchObject({ problems: [], rows: [{ state: 'a' }] });
    expect(one('')).toMatchObject({ problems: [], rows: [{ state: 'p' }] });
  });
  it('a u soldier is in the total and in no column', () => {
    const row = (state: ListState): ListRow => ({ asm: '1', rank: '', last: '', first: '', state });
    expect(listCheck([row('u'), row('p')], { total: 2, apo: 0, kol: 0, avail: 2, guardsN: 0 }, TODAY)).toEqual([]);
    expect(listPeople([row('u')])).toHaveLength(1);
  });
});

describe('listCheck grammar', () => {
  const R = (state: ListState, n: number): ListRow[] => Array.from({ length: n }, (_, i) => ({ asm: String(i), rank: '', last: '', first: '', state }));
  const row = (total: number, apo: number, kol: number) => ({ total, apo, kol, avail: 0, guardsN: 0 });
  it('singular and plural of each pair', () => {
    expect(listCheck(R('p', 1), row(52, 0, 0), TODAY)).toEqual(['Η λίστα έχει 1 στρατιώτη, ενώ η δύναμη στις 17/12/2026 είναι 52.']);
    expect(listCheck(R('p', 3), row(52, 0, 0), TODAY)).toEqual(['Η λίστα έχει 3 στρατιώτες, ενώ η δύναμη στις 17/12/2026 είναι 52.']);
    expect(listCheck([...R('k', 0), ...R('p', 2)], row(2, 0, 6), TODAY)).toEqual(['Η λίστα έχει 0 κωλυόμενους, ενώ στις 17/12/2026 είναι 6.']);
    expect(listCheck([...R('k', 1), ...R('p', 1)], row(2, 0, 6), TODAY)).toEqual(['Η λίστα έχει 1 κωλυόμενο, ενώ στις 17/12/2026 είναι 6.']);
    expect(listCheck([...R('k', 3), ...R('p', 1)], row(4, 0, 6), TODAY)).toEqual(['Η λίστα έχει 3 κωλυόμενους, ενώ στις 17/12/2026 είναι 6.']);
    expect(listCheck([...R('a', 1), ...R('p', 1)], row(2, 4, 0), TODAY)).toEqual(['Η λίστα έχει 1 απόντα, ενώ στις 17/12/2026 είναι 4.']);
    expect(listCheck([...R('a', 2), ...R('p', 1)], row(3, 4, 0), TODAY)).toEqual(['Η λίστα έχει 2 απόντες, ενώ στις 17/12/2026 είναι 4.']);
    expect(listCheck([...R('a', 0), ...R('p', 1)], row(1, 4, 0), TODAY)).toEqual(['Η λίστα έχει 0 απόντες, ενώ στις 17/12/2026 είναι 4.']);
  });
});

describe('titles', () => {
  it('colon form keeps the lowercase ordinal ending', () => {
    expect(upperOrd('ΔΥΝΑΜΗ: 3ος Λόχος ΓΙΑ 501 Τάγμα')).toBe('ΔΥΝΑΜΗ: 3ος ΛΟΧΟΣ ΓΙΑ 501 ΤΑΓΜΑ');
    expect(upperOrd('ΣΤΡΑΤΙΩΤΕΣ: 3ος Λόχος · ΣΤΙΣ 17/12/2026')).toBe('ΣΤΡΑΤΙΩΤΕΣ: 3ος ΛΟΧΟΣ · ΣΤΙΣ 17/12/2026');
  });
});

describe('own office in the ΑΣΜ check', () => {
  const p = { ...fakePeople(1)[0], asm: '777', rank: 'ΣΤΡ', last: 'Α', first: 'Β' };
  it('a clash with the own office has an own row with no order button and the own fix note', () => {
    const c = asmClashes([{ id: 'me', name: 'Μονάδα', people: [p], own: true }, { id: 'k', name: 'Λόχος', people: [p] }], TODAY);
    expect(c).toHaveLength(1);
    const own = c[0].rows.find((r) => r.own)!;
    expect(own.officeId).toBe('me');
    expect(isDirect(own)).toBe(false);
    expect(fixNote(own)).toBe(OWN_FIX);
    expect(seeId(own)).toBe('own');
    expect(isDirect(c[0].rows.find((r) => !r.own)!)).toBe(true);
    expect(clashRows(c)).toHaveLength(1);
  });
  it('the own office alone, or with no other office, never clashes', () => {
    expect(asmClashes([{ id: 'me', name: 'Μονάδα', people: [p], own: true }], TODAY)).toEqual([]);
  });
});
