// The cadre ranks of 2027 (PR 1): the list, one mark form, groups, spelling, order, reading, Excel list and ΗΚΑΙ rows.
import { describe, expect, it } from 'vitest';
import { byCadreRank } from '../src/core/cadre/cadre';
import { byRankName, screenCadre } from '../src/core/cadre/rankOrder';
import { hkRankOf } from '../src/core/duty/indexes';
import { cmpKey } from '../src/core/excel-in/cadreCols';
import { otherName } from '../src/core/excel-in/cellMapOther';
import { buildLexicon } from '../src/core/excel-in/lexicon';
import { rankLike } from '../src/core/excel-in/listCommon';
import { listColumns } from '../src/core/excel-in/sheetFormat';
import type { Cadre } from '../src/core/model/cadreRecord';
import type { UserLists } from '../src/core/model/lists';
import { capsOrd, upper } from '../src/core/lib/text';
import { guessHk, guessHkKnown } from '../src/core/people/hkRows';
import { listSpelling, rankDropdown, rankGroups } from '../src/core/people/rankGroups';
import { NEW_CADRE_RANKS } from '../src/core/people/rankNames';
import { CADRE_RANKS, itemKey, listOf, listRows, SOLDIER_RANKS } from '../src/core/people/ranks';

const OLD = CADRE_RANKS.slice(0, 15);
const cadre = (id: string, rank: string, hk = guessHk(rank), last = id): Cadre => ({
  id,
  rank,
  hk,
  last,
  first: 'Α',
  active: true,
});

describe('the list', () => {
  it('keeps the old ranks and adds 21', () => {
    expect(OLD[0]).toBe('ΣΤΡ');
    expect(OLD[14]).toBe('ΔΕΑ');
    expect(NEW_CADRE_RANKS).toHaveLength(21);
    expect(CADRE_RANKS).toHaveLength(36);
    expect(SOLDIER_RANKS).toEqual(['ΣΤΡ', 'ΥΔΝΕΑΣ', 'ΔΝΕΑΣ', 'ΛΧΙΑΣ', 'ΔΕΑ']);
  });
  it('writes the class with U+0384, which capitals keep', () => {
    const r = NEW_CADRE_RANKS[1];
    expect(r).toBe('ΔΝΕΑΣ Α\u0384');
    expect([upper(r), capsOrd(r), r.toUpperCase()]).toEqual([r, r, r]);
  });
  it('reads every mark after the class letter as the same rank', () => {
    for (const mark of ["'", '’', '‘', '´', 'ʹ', '`', '\u0374'])
      expect(itemKey('ανθστης α' + mark)).toBe(itemKey('ΑΝΘΣΤΗΣ Α\u0384'));
    expect(itemKey('ΑΝΘΣΤΗΣ Α΄')).not.toBe(itemKey('ΑΝΘΣΤΗΣ Β΄'));
    expect(itemKey('ΑΝΘΣΤΗΣ Α΄')).not.toBe(itemKey('ΑΝΘΣΤΗΣ'));
  });
  it('changes no other key', () => {
    expect(itemKey("Άδεια Α' τριμήνου")).toBe("ΑΔΕΙΑ Α' ΤΡΙΜΗΝΟΥ");
    expect(OLD.map(itemKey)).toEqual(OLD);
  });
  it('shows a rank the user already added once, and his ΗΚΑΙ row wins', () => {
    const lists: UserLists = { cadreRanks: { add: [{ name: "ΑΝΘΣΤΗΣ Α'", hk: 'ΔΕΑ' }] } };
    expect(listRows(lists, 'cadreRanks').filter((r) => itemKey(r.name) === itemKey('ΑΝΘΣΤΗΣ Α΄'))).toHaveLength(1);
    expect(listOf(lists, 'cadreRanks')).toHaveLength(36);
    expect(guessHk('ΑΝΘΣΤΗΣ Α΄', lists)).toBe('ΔΕΑ');
  });
});

describe('groups and spelling', () => {
  it('puts every rank in one group', () => {
    const groups = rankGroups([...CADRE_RANKS, 'ΜΥ']);
    expect(groups.map((g) => g.label)).toEqual([
      'Αξιωματικοί',
      'Υπαξιωματικοί και ΕΠΟΠ',
      'Με επιλογή',
      'Παλιοί βαθμοί',
      'Δικοί σου βαθμοί',
    ]);
    expect(groups.flatMap((g) => g.options).sort()).toEqual([...CADRE_RANKS, 'ΜΥ'].sort());
    expect(groups[1].options.slice(0, 3)).toEqual(['ΑΝΘΣΤΗΣ Α΄', 'ΑΝΘΣΤΗΣ Β΄', 'ΑΛΧΙΑΣ Α΄']);
    expect(groups[4].options).toEqual(['ΜΥ']);
    expect(rankGroups(['ΛΓΟΣ']).map((g) => g.label)).toEqual(['Αξιωματικοί']);
  });
  it('gives the spelling of the list', () => {
    expect(listSpelling(undefined, "ΑΝΘΣΤΗΣ Α'")).toBe('ΑΝΘΣΤΗΣ Α΄');
    expect(listSpelling(undefined, 'Αρχιλοχίας Α΄ Τάξης')).toBe('ΑΛΧΙΑΣ Α΄');
    expect(listSpelling(undefined, "Επιλοχίας Β' Τάξης")).toBe('ΕΠΛΧΙΑΣ Β΄');
    expect(listSpelling(undefined, 'ΜΥ')).toBe('ΜΥ');
    expect(listSpelling(undefined, '')).toBe('');
  });
});

describe('order', () => {
  const ids = (list: Cadre[]) => list.map((c) => c.id);
  it('old < Β΄ < Α΄ < selection inside each step, on screen and on paper', () => {
    const list = [
      cadre('old', 'ΕΠΛΧΙΑΣ'),
      cadre('b', 'ΕΠΛΧΙΑΣ Β΄'),
      cadre('sel', 'ΕΠΛΧΙΑΣ ΔΚΣΗΣ Α΄'),
      cadre('a', 'ΕΠΛΧΙΑΣ Α΄'),
      cadre('al', 'ΑΛΧΙΑΣ Β΄'),
      cadre('lx', 'ΛΧΙΑΣ ΒΟΗΘ. ΕΠΙΤ.'),
    ];
    const want = ['al', 'sel', 'a', 'b', 'old', 'lx'];
    expect(ids(screenCadre(list))).toEqual(want);
    expect(ids([...list].sort(byCadreRank))).toEqual(want);
  });
  it('a rank that only its ΗΚΑΙ row is known for stands with that row', () => {
    const list = [cadre('dn', 'ΔΝΕΑΣ'), cadre('full', 'Επιλοχίας'), cadre('al', 'ΑΛΧΙΑΣ'), cadre('x', 'ΜΥ', 'Λοχίες')];
    expect(ids(screenCadre(list))).toEqual(['al', 'full', 'dn', 'x']);
    expect(byRankName(list[3], list[0])).toBeGreaterThan(0);
  });
});

describe('ΗΚΑΙ rows', () => {
  it.each([
    ['ΔΝΕΑΣ', 'Δεκανείς'],
    ['ΛΧΙΑΣ', 'Λοχίες'],
    ['ΕΠΛΧΙΑΣ', 'Επιλοχίες'],
    ['ΑΛΧΙΑΣ', 'Αρχιλοχίες'],
    ['ΑΝΘΣΤΗΣ', 'Ανθυπασπιστές'],
  ])('every new rank of %s is on its row', (step, row) => {
    for (const r of NEW_CADRE_RANKS.filter((x) => x.startsWith(step + ' ')))
      expect([r, guessHkKnown(r)]).toEqual([r, row]);
  });
  it('reads ΕΠΧΙΑΣ and ΕΠΙΛΧΙΑΣ as Επιλοχίες and keeps ΕΠΧΟΣ a major', () => {
    expect(['ΕΠΧΙΑΣ', 'ΕΠΙΛΧΙΑΣ'].map((r) => guessHk(r))).toEqual(['Επιλοχίες', 'Επιλοχίες']);
    expect(['ΕΠΧΟΣ', 'ΕΠΛΧΟΣ'].map((r) => guessHk(r))).toEqual(['Επίλαρχοι', 'Επίλαρχοι']);
  });
  it('reads the short NCO ranks of a soldier', () => {
    expect(['ΑΝΘΣΤΗΣ', 'ΑΝΘΣΤΗΣ Α΄'].map((r) => hkRankOf(r))).toEqual(['Ανθυπασπιστές', 'Ανθυπασπιστές']);
    expect(['ΑΛΧΙΑΣ', 'ΕΠΛΧΙΑΣ', 'ΕΠΧΙΑΣ', 'ΛΧΙΑΣ'].map((r) => hkRankOf(r))).toEqual([
      'Αρχιλοχίες',
      'Επιλοχίες',
      'Επιλοχίες',
      'Λοχίες',
    ]);
  });
});

describe('reading files', () => {
  const lex = buildLexicon();
  it('knows the short names and the full words', () => {
    const texts = [...NEW_CADRE_RANKS, 'Αρχιλοχίας Α΄ Τάξης', "Επιλοχίας Β' Τάξης", 'Ανθυπασπιστής Α΄ Τάξης'];
    for (const t of texts) expect([t, rankLike(lex, t)]).toEqual([t, true]);
    expect(lex.match("Επιλοχίας Β' Τάξης", { kinds: ['rank'] }).concept).toBe('rank:ΕΠΙΛΟΧΙΑΣ');
    expect(lex.match('ΕΠΛΧΙΑΣ ΔΚΣΗΣ Γ΄', { kinds: ['rank'] }).concept).toBe('rank:ΕΠΙΛΟΧΙΑΣ');
  });
  it('sees another mark or the full words as the same value in a cell', () => {
    const s = { settings: {} } as unknown as Parameters<typeof cmpKey>[2];
    expect(cmpKey('rank', "ΑΝΘΣΤΗΣ Α'", s)).toBe(cmpKey('rank', 'ΑΝΘΣΤΗΣ Α΄', s));
    expect(cmpKey('rank', 'Αρχιλοχίας Α΄ Τάξης', s)).toBe(cmpKey('rank', 'ΑΛΧΙΑΣ Α΄', s));
  });
  it('knows a person of another unit with a new rank', () => {
    expect(otherName('ΛΧΙΑΣ Α΄ (ΤΘ) ΔΟΚΙΜΟΣ ΝΙΚΟΣ')).toBe(true);
    expect(otherName('ΕΠΛΧΙΑΣ ΔΚΣΗΣ Β΄ ΔΟΚΙΜΟΣ ΝΙΚΟΣ')).toBe(true);
  });
});

describe('the Excel list', () => {
  const sheet = (ranks: string[]) => ({
    name: 'Σ',
    rows: [['ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ'], ...ranks.map((r) => [r, 'ΔΟΚΙΜΟΣ'])],
  });
  const items = (ranks: string[], lists?: UserLists) =>
    listColumns('cadres', sheet(ranks) as never, { header: 0, cols: { rank: 0, last: 1 } } as never, lists)[0].items;
  it('keeps every rank of before, and the ten class ranks, within 250 characters', () => {
    const got = items([]);
    expect(got.join(',').length).toBeLessThanOrEqual(250);
    expect(got).toEqual(expect.arrayContaining([...OLD, ...NEW_CADRE_RANKS.slice(0, 10)]));
  });
  it('puts the ranks in use first, so a rank by selection is not cut', () => {
    const got = items(['ΑΝΘΣΤΗΣ ΓΕΕΘΑ', "ΛΧΙΑΣ Α'", 'ΜΥ']);
    expect(got.slice(0, 3)).toEqual(['ΛΧΙΑΣ Α΄', 'ΑΝΘΣΤΗΣ ΓΕΕΘΑ', 'ΜΥ']);
    expect(got.join(',').length).toBeLessThanOrEqual(250);
  });
  it('keeps the user own rank before the new ones', () => {
    expect(rankDropdown(listOf({ cadreRanks: { add: [{ name: 'ΜΥ' }] } }, 'cadreRanks'), []).indexOf('ΜΥ')).toBe(15);
  });
});
