// The new rank of one person from his category and his class or year (ranks of 2027).
//
// Purpose: `proposeRank`, the tables of ΦΕΚ Β 5690/2026 (permanent NCOs, by ΑΣΣΥ class) and ΦΕΚ Β 5727/2026 (ΕΠΟΠ, by
//   year of enlistment).
// Does NOT: save anything, keep the category or the year (they are not stored), or decide the ΗΚΑΙ row.
// Owner layer: core/people (pure; imports only rank keys).
// Why: the app must not guess: a class or year that the ΦΕΚ does not name gets no proposal and says so.
// Covering test: test/ranks-next.test.ts.
import { itemKey } from './ranks';

/** «Μόνιμος» (ΑΣΣΥ), «ΕΠΟΠ», «ΕΜΘ». */
export type RankCategory = 'perm' | 'epop' | 'emth';

/** A rank to propose, «keeps his rank», or the reason there is no proposal ('' = nothing was typed yet). */
export type RankProposal = { rank: string } | { keep: true } | { why: string };

const years = (from: number, to: number, rank: string): [number, string][] =>
  Array.from({ length: to - from + 1 }, (_, i) => [from + i, rank]);

// ΦΕΚ Β 5690/2026; 2014 depends on the rank (below), 2017 and 2026 are not in it
const PERM = new Map<number, string>([
  ...years(2009, 2013, 'ΑΝΘΣΤΗΣ Α΄'),
  [2014, 'ΑΛΧΙΑΣ Α΄'],
  ...years(2015, 2016, 'ΑΛΧΙΑΣ Β΄'),
  ...years(2018, 2022, 'ΑΛΧΙΑΣ Β΄'),
  ...years(2023, 2024, 'ΕΠΛΧΙΑΣ Α΄'),
  [2025, 'ΕΠΛΧΙΑΣ Β΄'],
]);
// ΦΕΚ Β 5727/2026
const EPOP = new Map<number, string>([
  ...years(2002, 2003, 'ΑΛΧΙΑΣ'),
  ...years(2004, 2006, 'ΕΠΛΧΙΑΣ Α΄'),
  ...years(2007, 2010, 'ΕΠΛΧΙΑΣ Β΄'),
  [2017, 'ΛΧΙΑΣ Β΄'],
  ...years(2020, 2021, 'ΔΝΕΑΣ Α΄'),
  ...years(2022, 2024, 'ΔΝΕΑΣ Β΄'),
  [2025, 'ΣΤΡ'],
]);

/**
 * @param year the ΑΣΣΥ class (permanent) or the year of enlistment (ΕΠΟΠ), 4 digits; null when not typed
 * @param current the rank of today: a permanent NCO of class 2014 who is already ΑΝΘΣΤΗΣ was promoted in 2026
 */
export function proposeRank(category: RankCategory, year: number | null, current: string): RankProposal {
  if (category === 'emth') return { keep: true };
  if (!year) return { why: '' };
  if (category === 'perm' && year === 2014 && /^ΑΝΘ(ΣΤ|ΥΠΑΣΠ)/.test(itemKey(current))) return { rank: 'ΑΝΘΣΤΗΣ Β΄' };
  const rank = (category === 'perm' ? PERM : EPOP).get(year);
  if (rank) return { rank };
  return {
    why:
      category === 'perm'
        ? 'Το ΦΕΚ Β΄ 5690/2026 δεν έχει τη σειρά ' + year
        : 'Το ΦΕΚ Β΄ 5727/2026 δεν έχει το έτος ' + year,
  };
}
