// The planned cadre rank: how it is read, applied and seen on a later day (ranks of 2027, PR 2).
//
// Purpose: `readRankNext` (never throws), `cadreWithRank` / `personWithRank` (one record with its new rank),
//   `withRanksOn` (the state as the papers of a day see it), `rankPeople` / `openRankPeople` (who the window lists and
//   who still waits for an answer).
// Does NOT: propose a rank (rankProposal.ts), write history or run by itself (the commands `setNewRanks`, `applyRanks`).
// Owner layer: core/people (no fs, no Electron, no React).
// Why: the command, the daily job and `produce` must change a record in the same way, so that a paper for 1/1 made on
//   31/12 has the same bytes as the one made after the job ran.
// Covering test: test/ranks-next.test.ts.
import type { ISODate } from '../lib/dates';
import type { Cadre } from '../model/cadreRecord';
import type { UserLists } from '../model/lists';
import type { Person, RankNext } from '../model/person';
import type { AppState } from '../model/state';
import { guessHk } from './hkRows';
import { listSpelling } from './rankGroups';
import { OLD_STEP_RANKS } from './rankNames';
import { isEpopOrigin, itemKey } from './ranks';

/** The planned rank of a record, or undefined when the stored value is missing or not whole. */
export function readRankNext(v: unknown): RankNext | undefined {
  const x = v as Partial<RankNext> | null | undefined;
  if (!x || typeof x.rank !== 'string' || !x.rank.trim()) return undefined;
  return typeof x.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.from) ? { rank: x.rank, from: x.from } : undefined;
}

// other spellings of the old ranks that a card or a file may hold
const OLD_SPELLINGS = [
  'ΕΠΧΙΑΣ',
  'ΕΠΙΛΧΙΑΣ',
  'ΑΡΧΙΛΧΙΑΣ',
  'ΔΕΚΑΝΕΑΣ',
  'ΛΟΧΙΑΣ',
  'ΕΠΙΛΟΧΙΑΣ',
  'ΑΡΧΙΛΟΧΙΑΣ',
  'ΑΝΘΥΠΑΣΠΙΣΤΗΣ',
];
const OLD_KEYS = new Set([...OLD_STEP_RANKS, ...OLD_SPELLINGS].map(itemKey));

/** True when `rank` is one of the ranks from before 2027 (ΔΝΕΑΣ … ΑΝΘΣΤΗΣ with no class), also in full words. */
export const isOldRank = (lists: UserLists | undefined, rank: string): boolean =>
  OLD_KEYS.has(itemKey(listSpelling(lists, rank.replace(/\./g, ''))));

/**
 * The member with `rank` now and no planned rank. His ΗΚΑΙ row follows the new rank only when it was the guess of the
 * old one: a row the user picked by hand stays.
 */
export function cadreWithRank(c: Cadre, rank: string, lists: UserLists | undefined): Cadre {
  const { rankNext: _, ...rest } = c;
  const follows = c.hk === guessHk(c.rank, lists, c.origin);
  return { ...rest, rank, hk: follows ? guessHk(rank, lists, c.origin) : c.hk };
}

/** The soldier with `rank` now and no planned rank (his ΗΚΑΙ row is read from the rank). */
export function personWithRank(p: Person, rank: string): Person {
  const { rankNext: _, ...rest } = p;
  return { ...rest, rank };
}

// the planned rank of a record that has started by `day`
const dueRank = (x: { rankNext?: RankNext }, day: ISODate): string | undefined => {
  const next = readRankNext(x.rankNext);
  return next && next.from <= day ? next.rank : undefined;
};

// the same list when no record is due
function applied<T extends { rankNext?: RankNext }>(list: T[], day: ISODate, set: (x: T, rank: string) => T): T[] {
  if (!list.some((x) => dueRank(x, day))) return list;
  return list.map((x) => {
    const rank = dueRank(x, day);
    return rank ? set(x, rank) : x;
  });
}

/**
 * The state as the papers of `day` see it: every planned rank that has started by then is applied.
 * @returns `s` itself (the same object) when nobody has such a rank, so papers without the feature do not change
 */
export function withRanksOn(s: AppState, day: ISODate): AppState {
  const lists = s.settings.lists;
  const cadreList = applied(s.cadreList, day, (c, rank) => cadreWithRank(c, rank, lists));
  const people = applied(s.people, day, personWithRank);
  return cadreList === s.cadreList && people === s.people ? s : { ...s, cadreList, people };
}

/** One person the window «Νέοι βαθμοί 2027» asks about. `key` = «c:<id>» (cadre) or «p:<id>» (soldier). */
export interface RankPerson {
  key: string;
  who: 'c' | 'p';
  id: string | number;
  rank: string;
  origin?: string;
  last: string;
  first: string;
  /** The ΗΚΑΙ row of a cadre member; a soldier's row is read from his rank. */
  hk?: string;
  next?: RankNext;
}

const rankPerson = (who: 'c' | 'p', x: Cadre | Person): RankPerson => ({
  key: who + ':' + x.id,
  who,
  id: x.id,
  rank: x.rank,
  ...(x.origin ? { origin: x.origin } : {}),
  last: x.last,
  first: x.first,
  ...('hk' in x ? { hk: x.hk } : {}),
  ...(readRankNext(x.rankNext) ? { next: readRankNext(x.rankNext) } : {}),
});

/**
 * Who the window lists, in the strength: cadre and ΕΠΟΠ / ΟΒΑ soldiers with a rank from before 2027, the ΣΤΡ among them
 * with origin ΕΠΟΠ / ΟΒΑ, and anyone with a planned rank. Officers and ΔΕΑ are never in it: their ranks did not change.
 */
export function rankPeople(s: AppState): RankPerson[] {
  const lists = s.settings.lists;
  // ΣΤΡ with origin ΕΠΟΠ / ΟΒΑ too: ΦΕΚ Β 5727/2026 gives ΔΝΕΑΣ to the ΕΠΟΠ of 2020-2024
  const epopStr = (x: Cadre | Person) => isEpopOrigin(x.origin) && itemKey(x.rank) === itemKey('ΣΤΡ');
  const asked = (x: Cadre | Person) =>
    x.active && (epopStr(x) || isOldRank(lists, x.rank) || !!readRankNext(x.rankNext));
  return [
    ...s.cadreList.filter(asked).map((c) => rankPerson('c', c)),
    ...s.people.filter((p) => isEpopOrigin(p.origin) && asked(p)).map((p) => rankPerson('p', p)),
  ];
}

/** Who still waits for an answer: no planned rank, not answered, and the question not closed for good. */
export function openRankPeople(s: AppState): RankPerson[] {
  const ask = s.settings.rankAsk;
  if (ask?.off) return [];
  const done = new Set(ask?.done ?? []);
  // the job of «Σήμερα» counts old ranks only: a unit is not told off for a ΣΤΡ who most often keeps the rank
  return rankPeople(s).filter((p) => !p.next && !done.has(p.key) && isOldRank(s.settings.lists, p.rank));
}
