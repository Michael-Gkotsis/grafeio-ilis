// PR 2.25 (P-188): a new version of the user's Excel: the columns go to it by their headings; same file name asks.
import { describe, expect, it } from 'vitest';
import { carryCols, carrySay, sameTplName } from '../src/core/reports/tplCarry';

const old = [
  { c: 1, f: 'aa', h: 'Α/Α' },
  { c: 2, f: 'name', h: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ' },
  { c: 3, f: 'rank', h: 'ΒΑΘΜΟΣ' },
  { c: 4, f: 'room', h: 'ΘΑΛΑΜΟΣ' },
];

describe('carryCols', () => {
  it('a new column in the middle moves the others; the same words find the same column', () => {
    const heads = [
      { c: 1, text: 'Α/Α', f: 'aa' },
      { c: 2, text: 'Ονοματεπώνυμο', f: 'name' },
      { c: 3, text: 'ΕΙΔΙΚΟΤΗΤΑ', f: 'spec' },
      { c: 4, text: 'ΒΑΘΜΟΣ', f: 'rank' },
      { c: 5, text: 'ΘΑΛΑΜΟΣ', f: 'room' },
    ];
    const got = carryCols(old, heads);
    expect(got.cols.map((x) => [x.f, x.c])).toEqual([
      ['aa', 1],
      ['name', 2],
      ['spec', 3],
      ['rank', 4],
      ['room', 5],
    ]);
    expect(got.moved).toEqual(['ΒΑΘΜΟΣ', 'ΘΑΛΑΜΟΣ']);
    expect(got.added).toEqual(['ΕΙΔΙΚΟΤΗΤΑ']);
    expect(got.lost).toEqual([]);
  });
  it('a heading with new words is matched by its item when only one heading fits', () => {
    const heads = [
      { c: 1, text: 'Α/Α', f: 'aa' },
      { c: 2, text: 'ΕΠΩΝΥΜΟ ΟΝΟΜΑ', f: 'name' },
      { c: 3, text: 'ΒΑΘΜΟΣ', f: 'rank' },
      { c: 4, text: 'ΘΑΛΑΜΟΣ', f: 'room' },
    ];
    const got = carryCols(old, heads);
    expect(got.renamed).toEqual(['ΕΠΩΝΥΜΟ ΟΝΟΜΑ']);
    expect(got.cols.find((x) => x.f === 'name')).toMatchObject({ c: 2, h: 'ΕΠΩΝΥΜΟ ΟΝΟΜΑ' });
  });
  it('a column with no heading in the new file is lost and said; a column with no heading text stays', () => {
    const heads = [
      { c: 1, text: 'Α/Α', f: 'aa' },
      { c: 2, text: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', f: 'name' },
    ];
    const got = carryCols([...old, { c: 9, f: 'text', text: 'ΝΑΙ' }], heads);
    expect(got.lost).toEqual(['ΒΑΘΜΟΣ', 'ΘΑΛΑΜΟΣ']);
    expect(got.cols.some((x) => x.f === 'text' && x.c === 9)).toBe(true);
    expect(carrySay(got, 2, 1)).toMatch(/Δεν βρέθηκαν.*ΒΑΘΜΟΣ.*ΘΑΛΑΜΟΣ/);
  });
});

describe('sameTplName', () => {
  const t = [
    { id: 'a', name: 'ΣΤΟΙΧΕΙΑ ΟΠΛΙΤΩΝ', file: 'a.xlsx' },
    { id: 'b', name: 'Φτιαγμένο', file: 'b.xlsx', built: {} as never },
  ];
  it('finds the saved file of the user with the same name (case and accents do not count)', () => {
    expect(sameTplName(t, 'Στοιχεία Οπλιτών')?.id).toBe('a');
    expect(sameTplName(t, 'Φτιαγμένο')).toBeUndefined();
    expect(sameTplName(t, 'Άλλο')).toBeUndefined();
  });
});
