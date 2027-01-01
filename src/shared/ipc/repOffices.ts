// The offices a table of records of a form can take its rows from, in the IPC contract.
//
// Purpose: `RepOfficesApi` (`repOffices`, part of `Api`): what each office would give, and the rows of the chosen ones.
//   The window has no copies of the offices, so its screens ask this and count nothing themselves.
// Does NOT: make the paper (main/features/reports does) or store the choice (`RecDef.offices` of the form).
// Owner layer: shared/ipc (architecture).
// Why: kept out of types.ts, which is at its size limit.
// Covering test: test/rec-offices.test.ts, test/ipc-contract.test.ts.
import type { ISODate } from '../../core/lib/dates';
import type { RecDef } from '../../core/reports/recTypes';
import type { Fail } from './results';

/** One office of the tree; `depth` 0 = the own office. `n` = its rows for this table and its conditions. */
export interface RepOffice {
  id: string;
  name: string;
  depth: number;
  n: number;
  /** The day of its newest data ('YYYY-MM-DD'). */
  at?: string;
  /** The time of that day ('HH:MM'). */
  time?: string;
  self?: true;
  /** Its rows cannot be read: no package yet, or it has no app. */
  why?: 'noPack' | 'noApp';
}
export interface RepOfficeRows {
  ok: true;
  /** Every office of the tree, also the ones not chosen. */
  offices: RepOffice[];
  /** The rows of the chosen offices, in the order of the paper. */
  rows: { name: string; office: string }[];
}
export interface RepOfficesApi {
  /** @param tday the own day of the table, when it has one */
  repOffices(rec: RecDef, tday: string | undefined, date: ISODate): Promise<RepOfficeRows | Fail>;
}
