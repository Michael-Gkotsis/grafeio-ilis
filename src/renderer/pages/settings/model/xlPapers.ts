// «Γράμματα Excel»: which papers the letters change and which keep their own (P-042).
// Purpose: `lookPapers` = two lists of paper names for the lines above the sample of the card.
// Does NOT: change a paper (the writers do: main/shared/excel and forms), judge a unit's own Excel file or read settings.
// Owner layer: renderer/pages/settings. Why: the sample shows a made-up name, so the user could not tell which of
//   his papers change with «Arial 11».
// Covering test: test/pr33-xl-papers.test.ts.
import { fnShown } from '../../../shared/lib/functions';
import type { Settings } from '../../../../core/model/settings';
import { HK } from '../../../../core/model/unit';

/** The papers in two groups: all the letters change, or only the header and the signatures can change. */
export interface LookPapers {
  /** Papers that take the font, the sizes and the alignment. */
  all: string[];
  /** Papers that keep the layout of the form: only the header and the signature letters you set apply. */
  headOnly: string[];
}

/**
 * @param hk the name of the unit's daily paper, `HK()` (ΗΚΑΙ or ΗΚΑΛ)
 * @returns the lists, in the words of the menu
 */
export function lookPapers(hk: string = HK(), st: Pick<Settings, 'hide'> = {}): LookPapers {
  const open = (list: [string, string][]) => list.filter(([, fn]) => fnShown(st, fn)).map(([name]) => name);
  return {
    all: open([
      ['Δυναμολόγιο και καταστάσεις', 'people'],
      ['Συνολικό δυναμολόγιο', 'people'],
      ['Στελέχη', 'cadre'],
      ['Οπλισμός', 'weapons'],
      ['Έλεγχος υπηρεσιών', 'guard'],
      ['Αναλύσεις', 'analyses'],
      ['Ημερολόγιο μήνα', 'people.cal'],
      ['τα έντυπά σου (Έντυπα)', 'reports'],
    ]),
    headOnly: open([
      [hk, 'hkai'],
      ['ΦΡΟΥΡΑ', 'guard'],
      ['Εξοδούχοι', 'outs'],
    ]),
  };
}

/** The sentences that say it: the second is left out when no paper keeps its own layout. */
export function lookPapersText(p: LookPapers, hd = true): string[] {
  const word = hd ? 'Η Ημερήσια Διαταγή (Word) δεν αλλάζει.' : '';
  const own = p.headOnly.length ? 'Μόνο κεφαλίδα και υπογραφές: ' + p.headOnly.join(', ') + '.' : '';
  const second = [own, word].filter(Boolean).join(' ');
  return ['Αλλάζουν όλα τα γράμματα: ' + p.all.join(', ') + '.', ...(second ? [second] : [])];
}
