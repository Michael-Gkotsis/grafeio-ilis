// Words of the own office level on «Σήμερα» and in the «Όλη η Μονάδα» tables (M7a, Michael 17/12).
//
// Purpose: `nowTitle` («Η Ταξιαρχία τώρα»), `officeColHead` and `totalColHead` (the heading of the column that names the
//   office).
// Does NOT: read the org file (the caller passes `org.self`) or count anything.
// Owner layer: renderer/shared/lib (pure; the tier table is core/org/tiers.ts). Why: the title said «Η Ίλη» for every
//   office that was not a λόχος, also for a πυροβολαρχία and a brigade.
// Covering test: test/gap-today-words.test.ts.
import { articleCap, belowTier, commonRow, tierOf, tierRow, type Tiered } from '../../../core/org/tiers';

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
 * The same column in a list of several offices: the noun of the level that the offices with people share («Λόχος/Ίλη»
 * for companies), «Γραφείο» when the levels differ.
 * @param offices - the own office and those of the total
 * @param names - the office names of the people in the list (`person.sub`)
 */
export function totalColHead(offices: readonly (Tiered & { name: string })[], names: ReadonlySet<string>): string {
  const row = commonRow(offices.filter((o) => names.has(o.name)));
  if (!row) return 'Γραφείο';
  return row.tier === 30 ? OFFICE_COL : row.noun;
}
