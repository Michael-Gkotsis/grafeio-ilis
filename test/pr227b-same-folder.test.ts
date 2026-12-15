// PR 2.27b: the question «Να πάνε εκεί και τα άλλα χαρτιά της μέρας;» (P-172, Michael 15/12).
import { describe, expect, it } from 'vitest';
import { movedForms, movedText, otherPapers, paperWhere } from '../src/renderer/pages/settings/model/sameFolder';
import type { FormKind } from '../src/shared/sources';

const LIST: [FormKind, string][] = [
  ['froura', 'ΦΡΟΥΡΑ'],
  ['hkai', 'ΗΚΑΙ'],
  ['outs', 'Εξοδούχοι'],
  ['check', 'Έλεγχος'],
];
const GENERAL = 'C:\\Users\\x\\Documents\\Γραφείο Ίλης';

describe('otherPapers', () => {
  it('lists the papers on another folder, the default folder when none is saved, never the check', () => {
    const forms = { hkai: { dir: 'E:\\Χαρτιά' } };
    const r = otherPapers(forms, LIST, 'froura', 'E:\\Χαρτιά', GENERAL);
    expect(r.map((p) => p.form)).toEqual(['outs']);
    expect(r[0].dir).toBe(GENERAL);
  });
  it('asks nothing when all write there already (slash and case do not count)', () => {
    const forms = { hkai: { dir: 'e:\\χαρτιά\\' }, outs: { dir: 'E:\\Χαρτιά' } };
    expect(otherPapers(forms, LIST, 'froura', 'E:\\Χαρτιά', GENERAL)).toEqual([]);
  });
});

describe('movedForms', () => {
  it('puts the folder on the picked and the other forms, keeps their other fields, changes nothing in place', () => {
    const forms = { hkai: { file: 'a.xlsx', monthly: false } };
    const others = otherPapers(forms, LIST, 'froura', 'E:\\X', GENERAL);
    const next = movedForms(forms, 'froura', others, 'E:\\X');
    expect(next.froura?.dir).toBe('E:\\X');
    expect(next.hkai).toEqual({ file: 'a.xlsx', monthly: false, dir: 'E:\\X' });
    expect(next.check).toBeUndefined();
    expect(forms.hkai).toEqual({ file: 'a.xlsx', monthly: false });
  });
});

describe('words', () => {
  it('short folder names and the toast', () => {
    expect(paperWhere({ form: 'outs', label: 'x', dir: GENERAL })).toBe('x › Έγγραφα › Γραφείο Ίλης');
    expect(movedText(3, 'E:\\Χαρτιά')).toBe('Τα 3 χαρτιά της μέρας θα βγαίνουν στο E: › Χαρτιά');
  });
});
