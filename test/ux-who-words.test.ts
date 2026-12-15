// UX v2 step 4 (plan 4/12, section 11): «Ποιος μπαίνει πού» in words. The sentence of a row, the quick buttons and the
// changes of many cells in ONE saved change (pages/settings/model/whoWords.ts). Made-up duties and lists only.
import { describe, expect, it } from 'vitest';
import type { DutyCol } from '../src/renderer/pages/guard/model/setup/dutyCols';
import {
  bulkTargets,
  siCells,
  siSetMany,
  statCells,
  statSetMany,
  whoSentence,
  type WhoCell,
} from '../src/renderer/pages/guard/model/setup/whoWords';
import { statCellOf } from '../src/shared/stat';

const col = (id: string, name: string, armed: boolean): DutyCol =>
  ({ id, name, armed, kind: 'sk', posts: [] }) as DutyCol;
const cols = [
  col('a', 'Θαλαμοφύλακας', false),
  col('b', 'Οπλοφύλακας', true),
  col('c', 'Μαγειρεία', false),
  col('d', 'Σκοπός', true),
];
const cell = (id: string, v: WhoCell['v'], armed = false): WhoCell => ({ id, name: id.toUpperCase(), armed, v });

describe('η πρόταση μιας γραμμής', () => {
  it('λέει «όλες» όταν όλες είναι Ναι', () => {
    const s = whoSentence([cell('a', 'yes'), cell('b', 'yes')]);
    expect(s.all).toBe(true);
    expect(s.text).toBe('Μπαίνει σε όλες τις υπηρεσίες (2).');
  });
  it('μετρά τις υπηρεσίες και ονομάζει όπου δεν μπαίνει και όπου μπαίνει τελευταίος', () => {
    const s = whoSentence([cell('a', 'yes'), cell('b', 'no'), cell('c', 'last'), cell('d', 'no')]);
    expect(s.all).toBe(false);
    expect(s.text).toBe('Μπαίνει σε 1 από 4 υπηρεσίες. Αν δεν υπάρχει άλλος: C. Δεν μπαίνει: B, D.');
  });
  it('κόβει τη λίστα στα τέσσερα ονόματα', () => {
    const many = ['a', 'b', 'c', 'd', 'e', 'f'].map((i) => cell(i, 'no'));
    expect(whoSentence(many).text).toContain('Δεν μπαίνει: A, B, C, D και άλλες 2.');
  });
});

describe('τα γρήγορα κουμπιά', () => {
  it('«Όλες Ναι» δίνει Ναι παντού, «Όλες οι ένοπλες Όχι» αγγίζει μόνο τις ένοπλες', () => {
    const cells = [cell('a', 'no'), cell('b', 'yes', true), cell('c', 'yes'), cell('d', 'yes', true)];
    expect([...bulkTargets(cells, 'yes').values()]).toEqual(['yes', 'yes', 'yes', 'yes']);
    expect([...bulkTargets(cells, 'armedNo')]).toEqual([
      ['b', 'no'],
      ['d', 'no'],
    ]);
  });
});

describe('Σ.Ι.: πολλά κελιά σε μία αλλαγή', () => {
  it('αποθηκεύει μία αλλαγή και δεν γράφει ό,τι ισχύει ήδη', () => {
    const lists = {};
    const target = bulkTargets(
      siCells(lists, 'Ι1', '', cols).map((c, i) => ({ ...c, armed: cols[i].armed })),
      'armedNo',
    );
    const ch = siSetMany(lists, 'Ι1', '', cols, target);
    expect(ch?.si.cells?.Ι1).toEqual({ b: false, d: false });
    expect(ch?.text).toBe('Ι1: αλλαγή σε 2 υπηρεσίες');
    const lists2 = { si: ch?.si };
    expect(siCells(lists2, 'Ι1', '', cols).map((c) => c.v)).toEqual(['yes', 'no', 'yes', 'no']);
    expect(siSetMany(lists2, 'Ι1', '', cols, target)).toBeNull();
  });
  it('«Όλες Ναι» σβήνει τα κελιά που γυρνούν στην αρχή', () => {
    const lists = { si: { cells: { Ι1: { b: false } } } };
    const ch = siSetMany(lists, 'Ι1', '', cols, new Map([['b', 'yes' as const]]));
    expect(ch?.si.cells).toEqual({});
  });
});

describe('Καταστάσεις: πολλά κελιά σε μία αλλαγή', () => {
  const now = (l: Parameters<typeof statCellOf>[0], b: DutyCol) => statCellOf(l, 'EA', undefined, b).v;
  it('γράφει μία αλλαγή για πολλά κελιά και προσπερνά όσα ισχύουν ήδη (το ΕΑ είναι αρχικά Όχι σε ένοπλη)', () => {
    const ch = statSetMany(
      {},
      'EA',
      '',
      cols,
      new Map([
        ['a', 'no' as const],
        ['b', 'no' as const],
      ]),
      now,
    );
    expect(ch?.text).toBe('ΕΑ: αλλαγή σε 1 υπηρεσία');
    expect(statCells(ch?.next ?? {}, 'EA', '', cols).map((c) => c.v)).toEqual(['no', 'no', 'last', 'no']);
  });
  it('δεν αλλάζει τίποτα όταν όλα είναι ήδη όπως ζητήθηκαν', () => {
    const target = new Map(statCells({}, 'EA', '', cols).map((c) => [c.id, c.v]));
    expect(statSetMany({}, 'EA', '', cols, target, now)).toBeNull();
  });
});
