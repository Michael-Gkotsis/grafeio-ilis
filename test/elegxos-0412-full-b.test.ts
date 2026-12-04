// Πλήρης έλεγχος (4/12), δεύτερο μέρος: «Βγήκαν οι εξοδούχοι», όνομα στη «Διαγραφή…», ΑΣΜ «….0» από Excel.
import { describe, it, expect } from 'vitest';
import { verbFor } from '../src/renderer/common';
import { deleteImpact } from '../src/shared/personDelete';
import { intText } from '../src/shared/roster';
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
