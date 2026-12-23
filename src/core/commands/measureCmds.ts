// The shapes of the commands of «Ευεργετικά Μέτρα» (PA.4), parts of the `Command` union in types.ts.
//
// Purpose: `SaveMeasureCmd` (add, change or hide an own measure) and `SetMemberMeasureCmd` (give a measure to a member,
//   change it, or end it).
// Does NOT: contain any logic or runtime code; it is types only. The handlers are in handlers/measures.ts.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: kept apart so types.ts stays under 400 lines. Both are additive: no new key of the database, no change of the
//   shape of an older command, so the undo patches of the previous version keep working.
// Covering test: test/pa4-measures-core.test.ts (type-checked through `npm run typecheck`).
import type { ISODate } from '../lib/dates';
import type { CadreWho } from '../model/cadreRecord';
import type { Measure } from '../model/measures';

/** The measure of `saveMeasure`: no `id` = a new measure; `hidden` true hides it (refused while a member still has it). */
export type MeasureIn = Omit<Measure, 'id'> & { id?: string };

/** Command `saveMeasure`: one own measure is added (no id), changed (its id) or hidden / shown (`hidden`). One undo. */
export type SaveMeasureCmd = { t: 'saveMeasure'; measure: MeasureIn };

/**
 * Command `setMemberMeasure`: member `cid` gets (`on: true`) or loses (`on: false`) measure `mid`. For an own measure
 * `from` (default today), `to`, `why` and `with` are written in `CadreDutyPerson.measures`; for a built-in one (`b:none`, `b:only`,
 * `b:no24`, `b:noDow`) the EXISTING fields of the member are written exactly as «Στοιχεία υπηρεσιών» writes them
 * (`services` for `b:only`, `days` for `b:noDow`; `from` is ignored). One undo.
 */
export type SetMemberMeasureCmd = {
  t: 'setMemberMeasure';
  cid: string;
  mid: string;
  on: boolean;
  from?: ISODate;
  to?: ISODate;
  why?: string;
  services?: string[];
  days?: number[];
  /** The partner of a measure with `pairNight`. */
  with?: string;
};

/**
 * Command `setCadreSkip` (PA.5, «Ποιος κάνει τι» of the cadre): member `cid` does NOT do service `svc` (`on: true`) or does it
 * again (`on: false`). Writes `CadreDutyPerson.skip`. One undo. @see test/pa5-who-core.test.ts
 */
export type SetCadreSkipCmd = { t: 'setCadreSkip'; cid: string; svc: string; on: boolean };

/**
 * Command `setCadreWho` (PA.6a, «Σ.Ι. και καταστάσεις» of the cadre): `settings.cadreWho` becomes `cadreWho` (already cleaned of
 * default cells by `core/cadre/cadreWhoRules.ts`; `undefined` = nothing stored). The only thing it writes. One undo.
 * @see test/pa6-cadre-si-core.test.ts
 */
export type SetCadreWhoCmd = { t: 'setCadreWho'; cadreWho: CadreWho | undefined; text?: string };

/** The commands of the measures and of the cadre «Ποιος κάνει τι» and «Σ.Ι. και καταστάσεις». */
export type MeasureCmd = SaveMeasureCmd | SetMemberMeasureCmd | SetCadreSkipCmd | SetCadreWhoCmd;
