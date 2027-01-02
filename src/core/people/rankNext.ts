// The planned cadre rank: how it is read, applied and seen on a later day (ranks of 2027, PR 2).
//
// Purpose: `readRankNext` (never throws), `cadreWithRank` / `personWithRank` (one record with its new rank),
//   `ranksApplied` (the planned ranks that are due, for the stored data), `withRanksOn` (the state as the papers of a
//   day see it, also a day before a planned rank started), `rankPeople` / `openRankPeople` (who the window lists and who
//   still waits for an answer).
// Does NOT: propose a rank (rankProposal.ts), write history or run by itself (the commands `setNewRanks`, `applyRanks`).
// Owner layer: core/people (no fs, no Electron, no React).
// Why: the command, the daily job and `produce` must change a record in the same way, so that a paper for 1/1 made on
//   31/12 has the same bytes as the one made after the job ran.
// Covering test: test/ranks-next.test.ts.
import type { ISODate } from '../lib/dates';
import type { Cadre } from '../model/cadreRecord';
import type { UserLists } from '../model/lists';
import type { Person, RankNext, RankWas } from '../model/person';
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

type Ranked = { rank: string; hk?: string; rankWas?: RankWas };

// The record of the past when `rank` starts on `from`: what he was until then. A second answer for the same day (or an
// earlier one) is a correction, so it keeps the first old rank.
function keptPast(x: Ranked, rank: string, from: ISODate): RankWas | undefined {
  const w = x.rankWas;
  const was =
    w && from <= w.until ? { ...w, until: from } : { rank: x.rank, ...(x.hk ? { hk: x.hk } : {}), until: from };
  return itemKey(was.rank) === itemKey(rank) ? undefined : was;
}

/**
 * The member with `rank` now and no planned rank. His ΗΚΑΙ row follows the new rank only when it was the guess of the
 * old one: a row the user picked by hand stays. `from` = the day the rank starts; the old one is kept for earlier days.
 */
export function cadreWithRank(c: Cadre, rank: string, lists: UserLists | undefined, from?: ISODate): Cadre {
  const { rankNext: _, ...rest } = c;
  const follows = c.hk === guessHk(c.rank, lists, c.origin);
  const out: Cadre = { ...rest, rank, hk: follows ? guessHk(rank, lists, c.origin) : c.hk };
  if (from) {
    const was = keptPast(c, rank, from);
    if (was) out.rankWas = was;
    else delete out.rankWas;
  }
  return out;
}

/** The soldier with `rank` now and no planned rank (his ΗΚΑΙ row is read from the rank). `from` as in `cadreWithRank`. */
export function personWithRank(p: Person, rank: string, from?: ISODate): Person {
  const { rankNext: _, ...rest } = p;
  const out: Person = { ...rest, rank };
  if (from) {
    const was = keptPast(p, rank, from);
    if (was) out.rankWas = was;
    else delete out.rankWas;
  }
  return out;
}

// the planned rank of a record that has started by `day`
const dueRank = (x: { rankNext?: RankNext }, day: ISODate): RankNext | undefined => {
  const next = readRankNext(x.rankNext);
  return next && next.from <= day ? next : undefined;
};

// the same list when `change` changes nobody
function changed<T>(list: T[], change: (x: T) => T): T[] {
  const out = list.map(change);
  return out.some((x, i) => x !== list[i]) ? out : list;
}

const applied = <T extends { rankNext?: RankNext }>(
  list: T[],
  day: ISODate,
  set: (x: T, next: RankNext) => T,
): T[] =>
  list.some((x) => dueRank(x, day))
    ? changed(list, (x) => {
        const next = dueRank(x, day);
        return next ? set(x, next) : x;
      })
    : list;

// the record as it was on a day before its applied rank started
function past<T extends Ranked>(x: T, day: ISODate): T {
  const w = x.rankWas;
  if (!w || day >= w.until) return x;
  const { rankWas: _, ...rest } = x;
  return { ...rest, rank: w.rank, ...(w.hk ? { hk: w.hk } : {}) } as T;
}

const withLists = (s: AppState, cadreList: Cadre[], people: Person[]): AppState =>
  cadreList === s.cadreList && people === s.people ? s : { ...s, cadreList, people };

/**
 * Every planned rank that has started by `day` applied: what the daily job stores. Never goes back.
 * @returns `s` itself when nothing is due
 */
export function ranksApplied(s: AppState, day: ISODate): AppState {
  const lists = s.settings.lists;
  return withLists(
    s,
    applied(s.cadreList, day, (c, n) => cadreWithRank(c, n.rank, lists, n.from)),
    applied(s.people, day, (p, n) => personWithRank(p, n.rank, n.from)),
  );
}

/**
 * The state as the papers of `day` see it: every planned rank that has started by then is applied, and one that was
 * applied but starts after `day` gives the old rank. For reading only, never stored.
 * @returns `s` itself (the same object) when nobody has such a rank, so papers without the feature do not change
 */
export function withRanksOn(s: AppState, day: ISODate): AppState {
  const now = ranksApplied(s, day);
  const back = <T extends Ranked>(list: T[]): T[] =>
    list.some((x) => x.rankWas && day < x.rankWas.until) ? changed(list, (x) => past(x, day)) : list;
  return withLists(now, back(now.cadreList), back(now.people));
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
