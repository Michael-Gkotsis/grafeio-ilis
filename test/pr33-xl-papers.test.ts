// PR 3.3: «Γράμματα Excel» names the papers that change (P-042) and the folder row id (P-041).
import { describe, expect, it } from 'vitest';
import { formRowId } from '../src/renderer/pages/settings/model/formsView';
import { lookPapers, lookPapersText } from '../src/renderer/pages/settings/model/xlPapers';

describe('lookPapers', () => {
  it('lists ΗΚΑΙ, ΦΡΟΥΡΑ and Εξοδούχοι as the papers that keep their own letters', () => {
    expect(lookPapers('ΗΚΑΙ').headOnly).toEqual(['ΗΚΑΙ', 'ΦΡΟΥΡΑ', 'Εξοδούχοι']);
    expect(lookPapers('ΗΚΑΛ').headOnly[0]).toBe('ΗΚΑΛ');
  });
  it('says which papers change and that the Word paper does not', () => {
    const [a, b] = lookPapersText(lookPapers('ΗΚΑΙ'));
    expect(a).toMatch(/^Αλλάζουν όλα τα γράμματα: Δυναμολόγιο/);
    expect(b).toMatch(/Μόνο κεφαλίδα και υπογραφές: ΗΚΑΙ, ΦΡΟΥΡΑ, Εξοδούχοι/);
    expect(b).toMatch(/Word/);
  });
});

describe('formRowId', () => {
  it('is one id for the row of the card «Έντυπα» that the folder list points at', () => {
    expect(formRowId('froura')).toBe('frm-froura');
  });
});
