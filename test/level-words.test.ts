// The words of a level (higher-office totals, step 6): how a sentence names one office, the heading of the office column,
// the words of the office that is shown and «Όλες οι ίλες».
import { switchLabel } from '../src/renderer/app/scopeModel';
import { describe, expect, it } from 'vitest';
import { officeObject, officeSubject, officeWords, seeOffice } from '../src/core/org';
import { unitKindOf, UNIT } from '../src/core/model/unit';
import { allOffices, shownUnit, totalColHead } from '../src/renderer/shared/lib/officeWords';
import { officeWordsOf } from '../src/renderer/pages/tableview/model/officeWords';
import { moveIntro } from '../src/renderer/features/office-move/model/words';
import { formHelp } from '../src/renderer/features/noapp-office/model/view';
import type { OrgFile } from '../src/core/org';

const company = { level: 'company' as const, name: '2ος Λόχος' };
const unit = { level: 'unit' as const, name: '503 Τάγμα' };

describe('one office in a sentence', () => {
  it('keeps the article only for a company named «…ος Λόχος»', () => {
    expect(officeSubject(company)).toBe('Ο 2ος Λόχος');
    expect(officeObject(company)).toBe('τον 2ο Λόχο');
    expect(seeOffice(company)).toBe('Δες τον');
  });

  it('writes «το γραφείο «…»» for every other name', () => {
    expect(officeSubject(unit)).toBe('Το γραφείο «503 Τάγμα»');
    expect(officeObject(unit)).toBe('το γραφείο «503 Τάγμα»');
    expect(seeOffice(unit)).toBe('Δες το');
    expect(officeSubject({ level: 'company', name: 'Λόχος Διοικήσεως' })).toBe('Το γραφείο «Λόχος Διοικήσεως»');
  });
});

describe('the offices below', () => {
  it('heads the column with the word of their level and kind', () => {
    const offices = [unit, company];
    expect(totalColHead(offices, new Set(['2ος Λόχος']), ['ili'])).toBe('Ίλη');
    expect(totalColHead(offices, new Set(['2ος Λόχος']))).toBe('Λόχος');
    expect(totalColHead(offices, new Set(['503 Τάγμα']))).toBe('Μονάδα');
    expect(totalColHead(offices, new Set(['503 Τάγμα', '2ος Λόχος']))).toBe('Γραφείο');
  });

  it('starts a filter with the right article', () => {
    expect(allOffices(officeWords([company], ['ili']))).toBe('Όλες οι ίλες');
    expect(allOffices(officeWords([company]))).toBe('Όλοι οι λόχοι');
    expect(allOffices(officeWords([company, unit]))).toBe('Όλα τα γραφεία');
  });

  it('says «Ίλες» in the tables for companies that are squadrons', () => {
    const org = { self: unit, children: [{ ...company, id: 'a' }] } as unknown as OrgFile;
    expect(officeWordsOf(org, 'ALL', ['ili']).Many).toBe('Ίλες');
    expect(officeWordsOf(org, 'ALL').Many).toBe('Λόχοι');
  });

  it('follows them in the move dialog and in the help of the Excel form', () => {
    expect(moveIntro({ level: 'company' }, 'ili')).toContain('Η ίλη στέλνει');
    expect(moveIntro()).toContain('Η μονάδα στέλνει');
    expect(formHelp('list', 'ίλη')).toContain('«Δυναμολόγιο ανά ίλη»');
  });
});

describe('the office that is shown', () => {
  const words = UNIT();

  it('keeps the words of the unit kind for a company', () => {
    expect(shownUnit(words)).toMatchObject({ nom: words.nom, gen: words.gen, all: words.all });
    expect(shownUnit(words, company).of).toBe(unitKindOf({}) === 'lochos' ? 'του Λόχου' : 'της Ίλης');
  });

  it('gives each unit kind its own article', () => {
    const pyr = { nom: 'Πυροβολαρχία', gen: 'Πυροβολαρχίας', all: 'Όλη η Πυροβολαρχία' };
    expect(shownUnit(pyr, company)).toEqual({ ...pyr, the: 'η Πυροβολαρχία', of: 'της Πυροβολαρχίας' });
    const loc = { nom: 'Λόχος', gen: 'Λόχου', all: 'Όλος ο Λόχος' };
    expect(shownUnit(loc)).toEqual({ ...loc, the: 'ο Λόχος', of: 'του Λόχου' });
  });

  it('has the words of the level for a higher office', () => {
    expect(shownUnit(words, { level: 'brigade' })).toEqual({
      nom: 'Ταξιαρχία',
      gen: 'Ταξιαρχίας',
      all: 'Όλη η Ταξιαρχία',
      the: 'η Ταξιαρχία',
      of: 'της Ταξιαρχίας',
    });
  });
});

describe('the button of the office switch', () => {
  const org = (level: 'company' | 'unit') =>
    ({ self: { id: 'me', name: 'Α', level }, children: [] }) as unknown as OrgFile;
  it('follows the unit kind of a company office', () => {
    expect(switchLabel(org('company'), null, false, undefined, 'ili')).toBe('Η Ίλη μόνη της');
    expect(switchLabel(org('company'), null, false, undefined, 'lochos')).toBe('Ο Λόχος μόνος του');
    expect(switchLabel(org('unit'), null, false, undefined, 'ili')).toBe('Η Μονάδα μόνη της');
  });
});
