// The shapes of the commands `addBlock`, `editBlock` and `addServices` (the services of a form), parts of the `Command` union in types.ts.
//
// Purpose: `AddBlockCmd`, `EditBlockCmd` and `AddServicesCmd` (PB.3a, the wizard «Οδηγός υπηρεσιών»), kept apart so types.ts
//   stays under 400 lines; `BlockCmd` is the union types.ts uses.
// Does NOT: contain any logic or runtime code; it is types only. The handlers are in blocks.ts and handlers/.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: moved verbatim out of types.ts (the file-size ratchet, rule 6) when main #526/#527 added fields; the union and
//   its `t` values are unchanged, so the undo patches and the IPC messages keep the same shapes.
// Covering tests: test/duty-blocks-view.test.ts, test/stay-change.test.ts (type-checked through `npm run typecheck`).
import type { ISODate } from '../lib/dates';
import type { BlockNeed, DutyKind, Phase } from '../model/duty';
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
  /** PD.1: the ARMED seats are «Χαλαρά» (`BlockDef.armLoose`); kept only for an armed duty of soldiers. */
  armLoose?: true;
  /** PD.1: the UNARMED seats of an armed duty are «Αυστηρά» (`BlockDef.unarmedStrict`); kept only with unarmed seats. */
  unarmedStrict?: true;
  /** PD.2a: «Μοιράζεται με την ΕΣΣΟ» (`BlockDef.essoShare`); kept only for a service of soldiers. */
  essoShare?: true;
  /** «Ζητά από τα δικά μου πεδία» (`BlockDef.need`); missing = asks for nothing. An unready rule is refused. */
  need?: BlockNeed;
  /** PD.1: the unarmed seats of an armed new service, as indexes in the order of its seats (0 = first); kept only when armed. */
  unarmedAt?: number[];
  /** First day the service is in force (P-177); missing = always, as before. Old undo entries do not have it. */
  from?: ISODate;
  /** The codes of the posts, in order (P-016, the code the clerk saw in the dialog); missing = the next free ones (Υ1…). */
  codes?: string[];
  /**
   * PC.4a: the index in the set's list of services where the new one goes (clamped to 0…length); missing = at the end, as
   * before. One command, so one undo. Old undo entries do not have it.
   */
  at?: number;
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
  // Λ/Υ, Δ/Υ: «Μπαίνουν αυτόματα και όσοι έχουν πόστο» (null = off, missing = as it is)
  withPost?: true | null;
  // «Αυστηρά άοπλη» (main #527): null = off, missing = as it is
  only?: 'unarmed' | null;
  // PD.1: «Χαλαρά» armed seats / «Αυστηρά» unarmed seats of an armed duty: true = on, null = off, missing = as it is
  armLoose?: true | null;
  unarmedStrict?: true | null;
  // PD.2a: «Μοιράζεται με την ΕΣΣΟ»: true = on, null = off, missing = as it is
  essoShare?: true | null;
  // «Ζητά από τα δικά μου πεδία»: null (or no condition) = off, missing = as it is
  need?: BlockNeed | null;
};

/** One service of the wizard: the fields of `addBlock` without `t` and `phase` (the command gives the set). */
export type ServiceIn = Omit<AddBlockCmd, 't' | 'phase'>;

/**
 * Where the services of `addServices` go: `current` = an existing set (`phase`); `new` = a new set of services named
 * `name`, a copy of `from` (the services, the seats and the services maps, exactly as `addPhase` makes it) or, with
 * `empty`, a set with no services of its own (only the permanent Λ/Υ-Δ/Υ of `from` stays, and no map is copied).
 */
export type ServicesSet =
  | { kind: 'current'; phase: Phase }
  | { kind: 'new'; name: string; from: Phase; empty: boolean };

/**
 * Command `addServices` (PB.3a, «Οδηγός υπηρεσιών»): the whole wizard as ONE change = one undo. It runs `addPhase` (when
 * the set is new) and then `addBlock` for each service, in order, on the same state. Putting the set in force is NOT here
 * (`setPhase` changes every day; the user picks it in the Θέσεις). @see test/pb3-svc-wizard.test.ts
 */
export type AddServicesCmd = { t: 'addServices'; set: ServicesSet; services: ServiceIn[] };

/** The block commands of the `Command` union. */
export type BlockCmd = AddBlockCmd | EditBlockCmd | AddServicesCmd;
