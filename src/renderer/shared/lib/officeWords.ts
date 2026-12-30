// Words of the own office level on «Σήμερα» and in the «Όλη η Μονάδα» tables (M7a, Michael 17/12).
//
// Purpose: `nowTitle` («Η Ταξιαρχία τώρα»), `officeColHead` and `totalColHead` (the heading of the column that names the
//   office), `allOffices` («Όλες οι ίλες») and `shownUnit` (the words for the office that is SHOWN).
// Does NOT: read the org file (the caller passes `org.self`) or count anything.
// Owner layer: renderer/shared/lib (pure; the tier table is core/org/tiers.ts). Why: the title said «Η Ίλη» for every
//   office that was not a λόχος, also for a πυροβολαρχία and a brigade.
// Covering test: test/gap-today-words.test.ts.
import { officeWords, type OfficeWords } from '../../../core/org/officeWord';
import { articleCap, belowTier, commonRow, tierOf, tierRow, type Tiered } from '../../../core/org/tiers';
import type { UnitKind } from '../../../core/model/settings';

/** The default heading of the office column (an office with no tree, a company, a unit). */
export const OFFICE_COL = 'Λόχος/Ίλη';

/**
 * «Ο Λόχος τώρα», «Η Ίλη τώρα», «Η Πυροβολαρχία τώρα» for a company (tier 30: the word of the unit kind, as always);
 * «Η Ταξιαρχία τώρα», «Η Διμοιρία τώρα» for another tier.
 * @param unitNom - `UNIT().nom`
 * @param self - `org.self`; null = no tree = a company
 */
export function nowTitle(unitNom: string, self?: Tiered | null): string {
  const row = tierRow(self ?? 30);
  if (row.tier !== 30) return articleCap(row.gender) + ' ' + row.noun + ' τώρα';
  return (unitNom === 'Λόχος' ? 'Ο' : 'Η') + ' ' + unitNom + ' τώρα';
}

/**
 * The heading of the column that names the office of each person in «Όλη η Μονάδα»: the noun of the tier BELOW the own
 * office. A unit (and a company, and no tree) keeps «Λόχος/Ίλη»; a brigade says «Μονάδα».
 */
export function officeColHead(self?: Tiered | null): string {
  if (!self) return OFFICE_COL;
  const below = belowTier(tierOf(self));
  return below === null || below === 30 ? OFFICE_COL : tierRow(below).noun;
}

/**
 * The same column in a list of several offices: the word of the level that the offices with people share («Ίλη», «Λόχος»,
 * «Μονάδα»), «Γραφείο» when the levels (or the kinds of the companies) differ.
 * @param offices - the own office and those of the total
 * @param names - the office names of the people in the list (`person.sub`)
 * @param kinds - the unit kinds of the companies, when known
 */
export function totalColHead(
  offices: readonly (Tiered & { name: string })[],
  names: ReadonlySet<string>,
  kinds: readonly UnitKind[] = [],
): string {
  const listed = offices.filter((o) => names.has(o.name));
  if (!commonRow(listed)) return 'Γραφείο';
  const one = officeWords(listed, kinds).one;
  return one.charAt(0).toUpperCase() + one.slice(1);
}

/** «Όλοι οι λόχοι», «Όλες οι ίλες», «Όλα τα γραφεία»: the first row of a filter of offices. */
export const allOffices = (w: OfficeWords): string =>
  (w.gender === 'm' ? 'Όλοι οι ' : w.gender === 'f' ? 'Όλες οι ' : 'Όλα τα ') + w.many;

/** The screen words for one office: «Ίλη», «Ίλης», «Όλη η Ίλη», «η Ίλη», «της Ίλης». */
export interface ShownUnit {
  nom: string;
  gen: string;
  all: string;
  the: string;
  of: string;
}

/**
 * The words for the office that is SHOWN (screen texts only, never a paper). A company (tier 30) keeps the words of its
 * unit kind, as always; a higher or lower office has the words of its level.
 * @param unit - `UNIT()`: the words of the unit kind in force
 * @param office - the office shown; null or missing = no tree = a company
 */
export function shownUnit(unit: { nom: string; gen: string; all: string }, office?: Tiered | null): ShownUnit {
  const row = tierRow(office ?? 30);
  if (row.tier === 30) {
    const m = unit.nom === 'Λόχος';
    return { ...unit, the: (m ? 'ο ' : 'η ') + unit.nom, of: (m ? 'του ' : 'της ') + unit.gen };
  }
  return { nom: row.noun, gen: row.gen.slice(row.gen.indexOf(' ') + 1), all: row.all, the: row.the, of: row.gen };
}
