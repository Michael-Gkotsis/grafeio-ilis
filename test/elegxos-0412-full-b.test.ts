// Full test (4/12), part two: «Βγήκαν οι εξοδούχοι», first name in «Διαγραφή…», ΑΣΜ «….0» from Excel, cadre in Ctrl+K.
// Port of the main test with the same name; rewrite import paths.
import { describe, it, expect } from 'vitest';
import { verbFor } from '../src/renderer/shared/model/useExportRunner';
import { findCadre } from '../src/renderer/app/usePaletteItems';
import { deleteImpact } from '../src/core/people/personDelete';
import { intText } from '../src/core/excel-in/roster';
import { fakeState } from './fixtures';

describe('το ρήμα ακολουθεί το άρθρο του εντύπου', () => {
  it('«Βγήκε η ΦΡΟΥΡΑ», «Βγήκαν οι εξοδούχοι»', () => {
    expect(verbFor('η ΦΡΟΥΡΑ του ΠΣΚ', 'βγει', 'βγουν')).toBe('βγει');
    expect(verbFor('οι εξοδούχοι και παραμένοντες', 'Βγήκε', 'Βγήκαν')).toBe('Βγήκαν');
    expect(verbFor('τα φύλλα', 'Βγήκε', 'Βγήκαν')).toBe('Βγήκαν');
  });
});

describe('«Διαγραφή…»: επώνυμο και όνομα', () => {
  it('δύο με το ίδιο επώνυμο ξεχωρίζουν από το όνομα', () => {
    const s = fakeState(3);
    const p = s.people[0];
    const im = deleteImpact(s, { pid: p.id }, '2026-12-04');
    expect(im.name).toContain(p.last + ' ' + p.first);
  });
});

describe('ΑΣΜ και τηλέφωνο από Excel', () => {
  it('«22100180420.0» → «22100180420», κενά έξω, άλλο κείμενο ίδιο', () => {
    expect(intText('22100180420.0')).toBe('22100180420');
    expect(intText('69 1234 5678')).toBe('6912345678');
    expect(intText('ΑΒ.0')).toBe('ΑΒ.0');
    expect(intText('12.5')).toBe('12.5');
  });
});

describe('Ctrl+K finds cadre members', () => {
  it('by surname without accents, by first name, only active ones', () => {
    const base = { rank: 'ΛΧΙΑΣ', hk: '', active: true } as const;
    const list = [
      { ...base, id: 'a', last: 'ΤΥΧΑΙΟΥ', first: 'ΟΝΟΜΑ' },
      { ...base, id: 'b', last: 'ΕΙΚΟΝΙΚΗΣ', first: 'ΜΑΡΙΑ' },
      { ...base, id: 'c', last: 'ΤΥΧΑΙΟΥ', first: 'ΑΛΛΟΣ', active: false },
    ];
    expect(findCadre(list, 'ΤΥΧΑΙΟΥ').map((c) => c.id)).toEqual(['a']);
    expect(findCadre(list, 'ΕΙΚΟΝ ΜΑΡ').map((c) => c.id)).toEqual(['b']);
  });
});
