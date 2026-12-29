// The word for the offices below in all its forms: «λόχοι», «ίλες», «πυροβολαρχίες» … or «γραφεία».
//
// Purpose: `officeWords(offices, kinds)`.
// Does NOT: read a file or a state (the caller takes the unit kinds from `joined.parts[].home.settings`).
// Owner layer: core/org (pure).
// Why: an office of tier 30 is a «Λόχος», an «Ίλη» or a «Πυροβολαρχία» by its unit kind, which `tiers.ts` does not know.
// Covering test: test/office-word.test.ts.
import type { UnitKind } from '../model/settings';
import { sameTier, tierRow, type Gender, type Tiered } from './tiers';

/** «λόχος», «λόχοι», «λόχου», «λόχο», «λόχων» and the gender of the noun. */
export interface OfficeWords {
  one: string;
  many: string;
  gen: string;
  acc: string;
  genMany: string;
  gender: Gender;
}

const SQUADRON: OfficeWords = { one: 'ίλη', many: 'ίλες', gen: 'ίλης', acc: 'ίλη', genMany: 'ιλών', gender: 'f' };
const BATTERY: OfficeWords = {
  one: 'πυροβολαρχία',
  many: 'πυροβολαρχίες',
  gen: 'πυροβολαρχίας',
  acc: 'πυροβολαρχία',
  genMany: 'πυροβολαρχιών',
  gender: 'f',
};
const OFFICE: OfficeWords = {
  one: 'γραφείο',
  many: 'γραφεία',
  gen: 'γραφείου',
  acc: 'γραφείο',
  genMany: 'γραφείων',
  gender: 'n',
};

const ofTier = (tier: Parameters<typeof tierRow>[0]): OfficeWords => {
  const r = tierRow(tier);
  return { ...r.lower, gender: r.gender };
};

/**
 * @param offices the offices below the word is about
 * @param kinds the unit kinds that are known for them (none: the words of `tiers.ts`)
 * @returns «γραφείο» for no office, offices of different tiers, or companies of different kinds
 */
export function officeWords(offices: readonly Tiered[], kinds: readonly UnitKind[] = []): OfficeWords {
  const tier = sameTier(offices);
  if (tier === null) return OFFICE;
  if (tier !== 30 || !kinds.length) return ofTier(tier);
  if (kinds.some((k) => k !== kinds[0])) return OFFICE;
  return kinds[0] === 'ili' ? SQUADRON : kinds[0] === 'pyr' ? BATTERY : ofTier(tier);
}
