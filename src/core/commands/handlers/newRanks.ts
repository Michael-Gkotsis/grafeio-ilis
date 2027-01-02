// Handlers: the planned cadre ranks (ranks of 2027).
//
// Purpose: `setNewRanks` (the window «Νέοι βαθμοί 2027» and «Βγάλ' το» of a card) and `applyRanks` (the daily job).
// Does NOT: propose ranks or decide the ΗΚΑΙ row (core/people/rankProposal.ts, rankNext.ts).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: both write a record through `cadreWithRank` / `personWithRank`, the functions `produce` uses for papers.
// Covering test: test/ranks-next.test.ts.
import { HK } from '../../model/unit';
import { dmy, type ISODate } from '../../lib/dates';
import type { Cadre } from '../../model/cadreRecord';
import type { Person } from '../../model/person';
import type { AppState } from '../../model/state';
import type { Settings } from '../../model/settings';
import { listSpelling } from '../../people/rankGroups';
import { itemKey, rankTxt } from '../../people/ranks';
import { cadreWithRank, personWithRank, ranksApplied, readRankNext } from '../../people/rankNext';
import type { NewRankRow } from '../newRankCmds';
import type { CommandOf, Ctx, Result } from '../types';

/** What one pass of `setNewRanks` changed, as names for the history line. */
interface Told {
  changed: string[];
  dropped: string[];
}

const named = (x: Cadre | Person, rank: string) => rankTxt(x) + ' ' + x.last + ' → ' + rank;
const upToFive = (names: string[]) =>
  names.slice(0, 5).join(', ') + (names.length > 5 ? ' και ' + (names.length - 5) + ' ακόμα' : '');

// one record with the answer of its row; the same object when the row changes nothing
function answered<T extends Cadre | Person>(
  s: AppState,
  x: T,
  row: NewRankRow,
  when: { from: ISODate; now: boolean },
  set: (rank: string) => T,
  told: Told,
): T {
  const rank = listSpelling(s.settings.lists, row.rank.trim().replace(/\s+/g, ' ').toUpperCase());
  if (!rank || itemKey(rank) === itemKey(x.rank)) {
    if (!x.rankNext) return x;
    told.dropped.push(rankTxt(x) + ' ' + x.last);
    const { rankNext: _, ...rest } = x;
    return rest as T;
  }
  const next = readRankNext(x.rankNext);
  if (!when.now && next?.rank === rank && next.from === when.from) return x;
  told.changed.push(named(x, rank));
  return when.now ? set(rank) : { ...x, rankNext: { rank, from: when.from } };
}

// the answered keys and «never ask again»; the same settings when nothing is new
function askedSettings(st: Settings, keys: string[], off: boolean): Settings {
  const old = st.rankAsk;
  const done = [...new Set([...(old?.done ?? []), ...keys])];
  if (done.length === (old?.done?.length ?? 0) && (!off || old?.off)) return st;
  return { ...st, rankAsk: { ...old, done, ...(off ? { off: true as const } : {}) } };
}

function savedText(told: Told, when: { from: ISODate; now: boolean }, kept: number, off: boolean): string {
  const parts = [
    told.changed.length
      ? (when.now ? 'Νέοι βαθμοί: ' : 'Νέοι βαθμοί από ' + dmy(when.from) + ': ') + upToFive(told.changed)
      : '',
    told.dropped.length ? 'Βγήκε ο νέος βαθμός: ' + upToFive(told.dropped) : '',
    off ? 'Νέοι βαθμοί 2027: η εφαρμογή δεν ρωτά πια' : '',
  ].filter(Boolean);
  if (parts.length) return parts.join('. ');
  return kept ? 'Νέοι βαθμοί 2027: ' + kept + (kept === 1 ? ' κρατά τον βαθμό' : ' κρατούν τον βαθμό') : '';
}

/** Handler of the command `setNewRanks`. */
export function handleSetNewRanks(s: AppState, c: CommandOf<'setNewRanks'>, ctx: Ctx): Result {
  const picked = c.rows.some((r) => r.rank.trim());
  if (picked && !/^\d{4}-\d{2}-\d{2}$/.test(c.from)) throw new Error('Διάλεξε από πότε ισχύουν οι νέοι βαθμοί');
  const when = { from: c.from, now: c.from <= ctx.today };
  const rows = new Map(c.rows.map((r) => [r.who + ':' + r.id, r]));
  const told: Told = { changed: [], dropped: [] };
  const lists = s.settings.lists;
  const cadreList = s.cadreList.map((x) => {
    const row = rows.get('c:' + x.id);
    return row ? answered(s, x, row, when, (rank) => cadreWithRank(x, rank, lists, when.from), told) : x;
  });
  const people = s.people.map((x) => {
    const row = rows.get('p:' + x.id);
    return row ? answered(s, x, row, when, (rank) => personWithRank(x, rank, when.from), told) : x;
  });
  // «Βγάλ' το» alone (every row '') is not an answer about who was asked
  const keys = [...(c.done ?? []), ...(picked ? rows.keys() : [])];
  const settings = askedSettings(s.settings, keys, !!c.off);
  const same = (a: readonly unknown[], b: readonly unknown[]) => a.every((x, i) => x === b[i]);
  const state: AppState = {
    ...s,
    ...(same(cadreList, s.cadreList) ? {} : { cadreList }),
    ...(same(people, s.people) ? {} : { people }),
    ...(settings === s.settings ? {} : { settings }),
  };
  const unchanged = state.cadreList === s.cadreList && state.people === s.people && settings === s.settings;
  return {
    state: unchanged ? s : state,
    text: unchanged
      ? ''
      : savedText(
          told,
          when,
          keys.length ? new Set(keys).size - told.changed.length - told.dropped.length : 0,
          !!c.off,
        ),
    files: when.now && told.changed.length ? [HK(), 'Υπηρεσίες', 'Έλεγχος υπηρεσιών'] : [],
  };
}

/** Handler of the command `applyRanks` (every day, by the app): no undo; no history line when nothing is due. */
export function handleApplyRanks(s: AppState, _c: CommandOf<'applyRanks'>, ctx: Ctx): Result {
  const state = ranksApplied(s, ctx.today);
  const texts = [
    ...state.cadreList.flatMap((x, i) => (x === s.cadreList[i] ? [] : [named(s.cadreList[i], x.rank)])),
    ...state.people.flatMap((x, i) => (x === s.people[i] ? [] : [named(s.people[i], x.rank)])),
  ];
  return {
    state,
    text: texts.length ? 'Νέοι βαθμοί που έφτασε η ημέρα τους: ' + texts.join(', ') : '',
    files: texts.length ? [HK(), 'Υπηρεσίες', 'Έλεγχος υπηρεσιών'] : [],
    source: 'auto',
    undoable: false,
  };
}
