// The shapes of the commands `addBlock` and `editBlock` (a service of a form), parts of the `Command` union in types.ts.
//
// Purpose: `AddBlockCmd` and `EditBlockCmd`, the two widest command shapes, kept apart so types.ts stays under 400 lines.
// Does NOT: contain any logic or runtime code; it is types only. The handlers are in blocks.ts and handlers/.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: moved verbatim out of types.ts (the file-size ratchet, rule 6) when main #526/#527 added fields; the union and
//   its `t` values are unchanged, so the undo patches and the IPC messages keep the same shapes.
// Covering tests: test/duty-blocks-view.test.ts, test/stay-change.test.ts (type-checked through `npm run typecheck`).
import type { ISODate } from '../lib/dates';
import type { DutyKind, Phase } from '../model/duty';
import type { ShiftDef } from '../model/shifts';

/** Command `addBlock`: a new service in the form `phase`. @see test/duty-blocks-view.test.ts */
export type AddBlockCmd = {
  t: 'addBlock';
  phase: Phase;
  name: string;
  kind?: DutyKind;
  armed: boolean;
  n: number;
  per?: number;
  hrs: string;
  off?: boolean;
  shift?: ShiftDef | null;
  armWeapon?: 'own' | 'post';
  hkCol?: string;
  who?: 'cadre' | 'soldiers';
  cadreGroup?: string;
  cadreAs?: string;
  // «Αυστηρά άοπλη» (main #527): kept only for an unarmed duty of soldiers
  only?: 'unarmed';
  /** First day the service is in force (P-177); missing = always, as before. Old undo entries do not have it. */
  from?: ISODate;
  /** The codes of the posts, in order (P-016, the code the clerk saw in the dialog); missing = the next free ones (Υ1…). */
  codes?: string[];
};

// nums/per (Michael, 4/11): numbers and people per number; the old n = nums. armed/hidden/armWeapon change from here
// too (not in Λ/Υ-Δ/Υ)
/** Command `editBlock`: change a service of the form `phase`; a missing field stays as it is. @see test/stay-change.test.ts */
export type EditBlockCmd = {
  t: 'editBlock';
  phase: Phase;
  id: string;
  name: string;
  n?: number;
  nums?: number;
  per?: number;
  hrs: Record<string, string>;
  hrsNum?: string[];
  move?: number;
  codes?: Record<string, string>;
  shift?: ShiftDef | null;
  armed?: boolean;
  hidden?: boolean;
  hkCol?: string;
  armWeapon?: 'own' | 'post';
  who?: 'cadre' | 'soldiers';
  cadreGroup?: string;
  cadreAs?: string;
  // the post keys that are unarmed seats of an armed duty (main #431); missing = as they are
  unarmed?: string[];
  // «Πότε ισχύει» (Michael 1/12, main #433): a day yyyy-mm-dd, null = clear, missing = as it is
  from?: ISODate | null;
  to?: ISODate | null;
  // «Ίδια άτομα για X μέρες» (main #435): null = off
  stay?: { days: number; from: ISODate; at?: string } | null;
  // «Αυστηρά άοπλη» (main #527): null = off, missing = as it is
  only?: 'unarmed' | null;
};
