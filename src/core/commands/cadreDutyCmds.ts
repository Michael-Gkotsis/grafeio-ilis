// The shapes of the commands `setCadreDuties` and `setCadreGroup`, parts of the `Command` union in types.ts.
//
// Purpose: `SetCadreDutiesCmd` (many duties of the cadre schedule at once) and `SetCadreGroupCmd` (the exact members of one
//   cadre-duty group from one list, PR 2.18), kept apart so types.ts stays under 400 lines.
// Does NOT: contain any logic or runtime code; it is types only. The handlers are in handlers/cadreDuty.ts and handlers/cadreGroup.ts.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: `setCadreDuties` moved verbatim out of types.ts (the file-size ratchet, rule 6); the union and its `t` values are
//   unchanged, so the undo patches and the IPC messages keep the same shapes. `setCadreGroup` is new and additive.
// Covering tests: test/cadre-duty-roster.test.ts, test/pr218-cadre-group.test.ts (type-checked through `npm run typecheck`).
import type { ISODate } from '../lib/dates';
import type { Cadre, CadreDuty, CadreSex } from '../model/cadreRecord';

/** Command `setCadreDuties`: many additions and deletions of duties at once (the auto-fill), with the «Μόνο στελέχη» posts. */
export type SetCadreDutiesCmd = {
  t: 'setCadreDuties';
  add: Omit<CadreDuty, 'id'>[];
  del: string[];
  text: string;
  seats?: { date: ISODate; k: string; cid: string }[];
};

/** Command `setCadreGroup`: group `gid` has exactly the members `cids` after it (one undo). @see test/pr218-cadre-group.test.ts */
export type SetCadreGroupCmd = { t: 'setCadreGroup'; gid: string; cids: string[] };

/**
 * Command `setCadreMember` (PR 2.35): member `cid` joins (`on: true`) or leaves (`on: false`) ONE group `gid`; his other groups
 * stay (one member can be in many groups). One undo. @see test/pr235-groups-core.test.ts
 */
export type SetCadreMemberCmd = { t: 'setCadreMember'; gid: string; cid: string; on: boolean };

/** Command `setCadreRankRow` (PR 2.35): the ΗΚΑΙ row of a built-in cadre rank ('' = the default). @see test/pr235-groups-core.test.ts */
export type SetCadreRankRowCmd = { t: 'setCadreRankRow'; rank: string; row: string };
/** Command `setRankSide` (PR 3 «Μετρά ως»): the rank counts as Αξιωματικός or Οπλίτης. @see test/ranks-side.test.ts */
export type SetRankSideCmd = { t: 'setRankSide'; rank: string; side: 'off' | 'nco' };
/**
 * The member of `saveCadre`. `sex` (PR 2.35): 'Α' or 'Θ'; '' clears it; missing keeps what the member has (an Excel import
 * never sends it).
 */
export type SaveCadreIn = Omit<Cadre, 'id' | 'active' | 'sex' | 'livesIn'> & {
  id?: string;
  active?: boolean;
  sex?: CadreSex | '';
  /** Missing keeps what the member has; false clears it. */
  livesIn?: boolean;
};

// the commands of «Ευεργετικά Μέτρα» (PA.4) live in measureCmds.ts; re-exported here so types.ts stays under 400 lines
export type { MeasureCmd } from './measureCmds';
