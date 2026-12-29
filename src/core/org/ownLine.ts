// The own office as one more office of the totals of «Όλη η Μονάδα»: first, before the offices below.
//
// Purpose: `selfOffice` (the entry a list of offices gets), `ownRows` (the line of the day numbers), `isOwnOffice`.
// Does NOT: apply to `sub:<id>` or one office (the caller asks only for the total), store anything or read a copy:
//   the numbers come from the live own state.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: an office with nothing below, or with no people of its own, gets nothing, so its screens and papers stay as before.
// Covering test: test/levels-own-line.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { ownCounts } from './ownPart';
import { officeRow, type OfficeRow } from './sums';
import type { ChildOffice, OrgFile } from './types';

/** The own office in a list of offices. `self` is never stored. */
export type OwnOffice = ChildOffice & { self: true };

/** True for the entry of the own office. */
export const isOwnOffice = (o: ChildOffice): o is OwnOffice => (o as Partial<OwnOffice>).self === true;

/** The own office, or null when it has nothing below it or no people of its own. */
export const selfOffice = (org: OrgFile, s: AppState): OwnOffice | null =>
  org.children.length && ownCounts(s) ? { ...org.self, self: true } : null;

/** The line of the own office for a day: one line or none. It is never late and has no package. */
export interface OwnRowLine {
  office: OwnOffice;
  row: OfficeRow;
  fresh: { ok: true };
  self: true;
}

/** `ownRows(...)` is put before the lines of the offices below. */
export function ownRows(org: OrgFile, s: AppState, date: ISODate): OwnRowLine[] {
  const office = selfOffice(org, s);
  return office ? [{ office, row: officeRow(s, date), fresh: { ok: true }, self: true }] : [];
}
