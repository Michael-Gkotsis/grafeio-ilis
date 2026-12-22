// Command shapes of the planned cadre ranks (ranks of 2027, PR 2). Handlers: handlers/newRanks.ts.
import type { ISODate } from '../lib/dates';

/** One person of `setNewRanks`: '' removes his planned rank; his rank of today means «he keeps it». */
export interface NewRankRow {
  who: 'c' | 'p';
  id: string | number;
  rank: string;
}

/**
 * The window «Νέοι βαθμοί 2027» and «Βγάλ' το» of a card, one undo. `from` not later than today changes the ranks at
 * once, else they are planned. `done` = «c:<id>» / «p:<id>» keys answered without a change; `off` = never ask again.
 * @see test/ranks-next.test.ts
 */
export type SetNewRanksCmd = { t: 'setNewRanks'; from: ISODate; rows: NewRankRow[]; done?: string[]; off?: true };

/** Every day, by the app: the planned ranks whose day has come. No undo. */
export type ApplyRanksCmd = { t: 'applyRanks' };

/** Both commands, for the union of `types.ts`. */
export type RankCmd = SetNewRanksCmd | ApplyRanksCmd;
