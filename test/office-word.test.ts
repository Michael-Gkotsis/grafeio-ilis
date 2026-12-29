// The word for the offices below (core/org/officeWord.ts): ίλες, λόχοι, πυροβολαρχίες or γραφεία.
import { describe, expect, it } from 'vitest';
import { officeWords } from '../src/core/org';
import { tableTitle } from '../src/renderer/pages/unit-today';

const co = { level: 'company' as const };
const platoon = { level: 'company' as const, tier: 20 };
const unit = { level: 'unit' as const };

describe('officeWords', () => {
  it('takes the word of the unit kind when all offices of tier 30 share it', () => {
    expect(officeWords([co, co], ['ili', 'ili'])).toEqual({
      one: 'ίλη',
      many: 'ίλες',
      gen: 'ίλης',
      acc: 'ίλη',
      genMany: 'ιλών',
      gender: 'f',
    });
    expect(officeWords([co, co], ['lochos'])).toMatchObject({ one: 'λόχος', many: 'λόχοι', acc: 'λόχο', gender: 'm' });
    expect(officeWords([co], ['pyr'])).toMatchObject({ many: 'πυροβολαρχίες', gender: 'f' });
  });
  it('says «γραφείο» for a mix of kinds or tiers, and for no office', () => {
    expect(officeWords([co, co], ['ili', 'lochos']).many).toBe('γραφεία');
    expect(officeWords([co, unit], ['ili']).many).toBe('γραφεία');
    expect(officeWords([]).many).toBe('γραφεία');
  });
  it('keeps the words of the tiers with no known kind, and for other tiers', () => {
    expect(officeWords([co]).many).toBe('λόχοι');
    expect(officeWords([unit], ['ili']).many).toBe('μονάδες');
    expect(officeWords([platoon], ['ili']).many).toBe('διμοιρίες');
  });
  it('gives the title of the table the article of the noun', () => {
    expect(tableTitle(officeWords([co], ['ili']))).toBe('Οι ίλες σήμερα');
    expect(tableTitle(officeWords([]))).toBe('Τα γραφεία σήμερα');
  });
});
