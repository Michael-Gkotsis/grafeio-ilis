// The word for the offices below in all its forms: «λόχοι», «ίλες», «πυροβολαρχίες» … or «γραφεία».
//
// Purpose: `officeWords(offices, kinds)` (the word for the offices below); `namedCompany`, `officeSubject`, `officeObject`,
//   `seeOffice` (how a sentence names ONE office: its name is the user's own text, so its gender is not known).
//   `deskNoun` (a desk after an article: «το 2ο Γραφείο», else «το γραφείο «Γραμματεία»»).
// Does NOT: read a file or a state (the caller takes the unit kinds from `joined.parts[].home.settings`).
// Owner layer: core/org (pure).
// Why: an office of tier 30 is a «Λόχος», an «Ίλη» or a «Πυροβολαρχία» by its unit kind, which `tiers.ts` does not know.
// Covering test: test/office-word.test.ts.
import type { UnitKind } from '../model/settings';
import { sameTier, tierOf, tierRow, type Gender, type Tiered } from './tiers';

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

type Named = Tiered & { name: string };

/** The one case where the gender of a name is certain: a company named «…ος Λόχος». */
const namedCompany = (o: Named): boolean => tierOf(o) === 30 && /(?:ος Λόχος|ΟΣ ΛΟΧΟΣ)$/.test(o.name.trim());

/** At the start of a sentence: «Ο 2ος Λόχος», else «Το γραφείο «503 Τάγμα»». */
export const officeSubject = (o: Named): string => (namedCompany(o) ? 'Ο ' + o.name : 'Το γραφείο «' + o.name + '»');

/** As an object: «τον 2ο Λόχο», else «το γραφείο «1η Διμοιρία»». */
export const officeObject = (o: Named): string =>
  namedCompany(o)
    ? 'τον ' + o.name.replace(/ος(?=\s|$)/g, 'ο').replace(/ΟΣ(?=\s|$)/g, 'Ο')
    : 'το γραφείο «' + o.name + '»';

/** The button of the late sentence: «Δες τον» (the company) or «Δες το» (the office). */
export const seeOffice = (o: Named): string => (namedCompany(o) ? 'Δες τον' : 'Δες το');

/**
 * A desk after an article («το», «στο», «από το»): «2ο Γραφείο» and «Κύριο γραφείο» read as they are; any other name is the
 * user's own word, so its gender is not known: «γραφείο «Γραμματεία»».
 */
export const deskNoun = (name: string): string =>
  // a stored proposal may lack the name: it stays empty
  !name?.trim() || /(ο|Ο) (γραφείο|Γραφείο|ΓΡΑΦΕΙΟ)$/.test(name.trim()) ? (name ?? '') : 'γραφείο «' + name + '»';

/** The same after «από» or «Περιμένει απάντηση από»: «2ο Γραφείο», but «το γραφείο «Γραμματεία»». */
export const deskFrom = (name: string): string => (deskNoun(name) === name ? name : 'το ' + deskNoun(name));
