// biome-ignore-all format: dense test code, in the style of the cell-map tests
// PC.1a (Michael, 16/12): the value words of a paper text ({date}, {ly}, {strength}…) in header lines, Έντυπα titles
//   and map text cells. A text with no word writes exactly as before; an unknown {x} stays; counts only when asked.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fakeState } from './fixtures';
import type { AppState } from '../src/core/model/state';
import type { DocHead } from '../src/core/model/docHead';
import { TEXT_WORDS, fillWords, headWords, sampleOf, wordsIn } from '../src/core/forms/textWords';
import { MAP_WORDS, mapText } from '../src/core/excel-in/cellMap';
import { cellValue } from '../src/core/reports/cellValue';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { fullName } from '../src/core/model/person';
import { rankTxt } from '../src/core/people/ranks';
import { currentEsso, essoName } from '../src/core/esso/esso';

vi.mock('../src/core/duty/hkaiCount', async () => {
  const real = await vi.importActual<typeof import('../src/core/duty/hkaiCount')>('../src/core/duty/hkaiCount');
  return { ...real, hkaiCounts: vi.fn(real.hkaiCounts) };
});

const D = '2026-12-15'; // Tuesday
const base = (): AppState => {
  const s = fakeState(30);
  return { ...s, settings: { ...s.settings, place: 'Αυλώνας', unitName: 'ΤΕΣΤ ΜΟΝΑΔΑ', unit: ['ΕΛΛΗΝΙΚΟΣ ΣΤΡΑΤΟΣ', 'Β΄ ΜΟΙΡΑ', ''], signers: { ...s.settings.signers, commander: 'Α. ΔΙΟΙΚΗΤΗΣ', sergeant: 'Β. ΛΟΧΙΑΣ' } } };
};
beforeEach(() => {
  vi.mocked(hkaiCounts).mockClear();
});

describe('PC.1a: κατάλογος λέξεων', () => {
  it('οι 12 παλιές λέξεις του χάρτη είναι στον κατάλογο, χωρίς διπλές', () => {
    const ws = TEXT_WORDS.map((x) => x.w);
    for (const w of MAP_WORDS) expect(ws).toContain(w);
    expect(new Set(ws).size).toBe(ws.length);
    expect(TEXT_WORDS.length).toBe(MAP_WORDS.length + 13);
  });
  it('ημερομηνίες', () => {
    const s = base();
    expect(fillWords('{date}|{dateShort}|{dateDay}|{dateNext}|{month}|{year}|{weekday}|{dateLong}', D, s))
      .toBe('15/12/2026|15/12/26|ΤΡΙΤΗ 15/12/2026|16/12/2026|ΔΕΚΕΜΒΡΙΟΣ 2026|2026|Τρίτη|15 ΔΕΚΕΜΒΡΙΟΥ 2026');
  });
  it('μονάδα, υπογράφοντες, ώρες', () => {
    const s: AppState = { ...base(), dayPlan: { [D]: { out: '18:30' } } };
    s.settings.dutyStart = '13:00';
    expect(fillWords('{unit1}/{unit2}/{unit3}/{unitName}/{place}/{commander}/{sergeant}', D, s)).toBe('ΕΛΛΗΝΙΚΟΣ ΣΤΡΑΤΟΣ/Β΄ ΜΟΙΡΑ//ΤΕΣΤ ΜΟΝΑΔΑ/Αυλώνας/Α. ΔΙΟΙΚΗΤΗΣ/Β. ΛΟΧΙΑΣ');
    expect(fillWords('{out} {back} {backDn} {change}', D, s)).toBe('18:30 22:00 06:00 13:00');
    expect(fillWords('{change}', D, base())).toBe('14:00');
  });
  it('Λ/Υ και Δ/Υ της μέρας, κενά όταν δεν υπάρχει κανείς', () => {
    const s = base();
    expect(fillWords('[{ly}][{dy}]', D, s)).toBe('[][]');
    const [p, q] = s.people;
    const s2: AppState = { ...s, guards: { [D]: { ly: p.id, dy: q.id } } };
    const line = (x: typeof p) => [rankTxt(x), x.spec ? '(' + x.spec + ')' : '', fullName(x)].filter(Boolean).join(' ');
    expect(fillWords('{ly}|{dy}', D, s2)).toBe(line(p) + '|' + line(q));
  });
  it('δύναμη, παρόντες, απόντες από τα ίδια νούμερα με την ΗΚΑΙ', () => {
    const s = base();
    const h = hkaiCounts(s, D);
    vi.mocked(hkaiCounts).mockClear();
    expect(fillWords('{strength}/{present}/{absent}', D, s)).toBe(`${h.total}/${h.avail}/${h.apo}`);
    expect(vi.mocked(hkaiCounts)).toHaveBeenCalledTimes(1); // one count for the three words
  });
  it('ΕΣΣΟ της μονάδας', () => {
    const s = base();
    const e = { s: 'Γ' as const, y: 2026, from: '2026-10-01' };
    expect(fillWords('{esso}', D, { ...s, settings: { ...s.settings, essos: e } })).toBe(essoName(e));
    const cur = currentEsso(s);
    expect(fillWords('{esso}', D, s)).toBe(cur ? essoName(cur) : '');
  });
});

describe('PC.1a: κανόνες του expander', () => {
  it('άγνωστη λέξη μένει όπως γράφτηκε, και οι ελληνικές ετικέτες του Excel δεν πειράζονται', () => {
    expect(fillWords('{foo} {ΗΜΕΡΟΜΗΝΙΑ} {date}', D, base())).toBe('{foo} {ΗΜΕΡΟΜΗΝΙΑ} 15/12/2026');
  });
  it('το «$» σε όνομα είναι όνομα, και η τιμή που έχει λέξη δεν ξαναγεμίζει', () => {
    const s = base(); s.settings.unitName = "A$&B $1 {date}"; 
    expect(fillWords('{unitName}', D, s)).toBe("A$&B $1 {date}");
  });
  it('χωρίς λέξη δεν μετράει τίποτα (τεμπέλικα νούμερα)', () => {
    const s = base();
    expect(fillWords('Κατάσταση {date} {ly} {esso} {unitName} {out}', D, s)).toContain('15/12/2026');
    expect(vi.mocked(hkaiCounts)).not.toHaveBeenCalled();
    fillWords('{strength}', D, s);
    expect(vi.mocked(hkaiCounts)).toHaveBeenCalledTimes(1);
  });
  it('κατάσταση μόνο με ώρες (χωρίς άτομα): οι λέξεις ημέρας δουλεύουν, οι υπόλοιπες βγαίνουν κενές', () => {
    const { rules, settings } = base();
    expect(fillWords('{date} [{strength}] [{ly}] [{esso}]', D, { rules, settings })).toBe('15/12/2026 [] [] []');
  });
  it('wordsIn και sampleOf', () => {
    expect(wordsIn('{date} και {foo} {date} {ly}').map((x) => x.w)).toEqual(['{date}', '{ly}']);
    expect(wordsIn('τίποτα')).toEqual([]);
    expect(sampleOf('{dateNext}', D, base())).toBe('16/12/2026');
  });
});

describe('PC.1a: οι γραφείς', () => {
  it('mapText: οι παλιές λέξεις δίνουν ό,τι έδιναν', () => {
    const s: AppState = { ...base(), dayPlan: { [D]: { out: '18:30', backOut: '23:15', backDn: '08:00' }, '2026-12-16': { backDn: '21:00' } } };
    expect(mapText('{date}-{dateLong}-{weekday}-{out}-{back}-{backDn}-{unitName}-{commander}-{sergeant}-{unit1}', D, s))
      .toBe('15/12/2026-15 ΔΕΚΕΜΒΡΙΟΥ 2026-Τρίτη-18:30-23:15-21:00-ΤΕΣΤ ΜΟΝΑΔΑ-Α. ΔΙΟΙΚΗΤΗΣ-Β. ΛΟΧΙΑΣ-ΕΛΛΗΝΙΚΟΣ ΣΤΡΑΤΟΣ');
    expect(mapText('ΧΩΡΙΣ ΛΕΞΗ', D, s)).toBe('ΧΩΡΙΣ ΛΕΞΗ');
  });
  it('headWords: μόνο τα κείμενα αλλάζουν, το ίδιο αντικείμενο όταν δεν έχει λέξη', () => {
    const head: DocHead = { id: 'h', name: 'x', z: [[{ k: 'text', t: 'ΗΜΕΡΑ {date}', b: true, sz: 9 }, { k: 'gap' }], [{ k: 'date' }, { k: 'img', id: 'abc', h: 2 }], [{ k: 'text', t: 'Χωρίς' }]] };
    const out = headWords(head, D, base());
    expect(out.z[0][0]).toEqual({ k: 'text', t: 'ΗΜΕΡΑ 15/12/2026', b: true, sz: 9 });
    expect(out.z[0][1]).toEqual({ k: 'gap' });
    expect(out.z[1]).toEqual(head.z[1]);
    expect(out.z[2]).toEqual(head.z[2]);
    const plain: DocHead = { ...head, z: [[{ k: 'text', t: 'Μόνο κείμενο' }], [], []] };
    expect(headWords(plain, D, base())).toBe(plain);
    expect(head.z[0][0]).toMatchObject({ t: 'ΗΜΕΡΑ {date}' }); // the setting is never changed
  });
  it('τίτλος Εντύπου με τη μέρα του πίνακα, και χωρίς λέξη όπως πριν', () => {
    const s = base();
    expect(cellValue(s, 'title', D, { title: 'ΚΑΤΑΣΤΑΣΗ {dateDay}', name: 'ν' }, 3)).toBe('ΚΑΤΑΣΤΑΣΗ ΤΡΙΤΗ 15/12/2026');
    expect(cellValue(s, 'title', '2026-12-20', { title: 'ΚΑΤΑΣΤΑΣΗ {dateDay}', name: 'ν' }, 3)).toBe('ΚΑΤΑΣΤΑΣΗ ΚΥΡΙΑΚΗ 20/12/2026');
    expect(cellValue(s, 'title', D, { title: '', name: 'Όνομα' }, 3)).toBe('Όνομα');
    expect(cellValue(s, 'date', D, { title: '', name: '' }, 0)).toBe('15/12/2026');
  });
});
