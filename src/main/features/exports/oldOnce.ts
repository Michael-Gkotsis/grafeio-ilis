// The warning about old cells of a unit's form shows once for each form and day (PR 2.15; P-158).
//
// Purpose: `oldOnce` takes the warnings of an export and drops the warning of `oldWarning` (cellMapOld.ts) when this form
//   already showed it for this day in this run of the app.
// Does NOT: change the paper, the other warnings or the map, and it keeps nothing on disk: after a restart the warning shows
//   once more. The preview and the trial of the map screen do not go through it, so they always say it.
// Owner layer: main/features/exports.
// Why: the same long warning came on every paper of every export, so the sergeant stopped reading the warnings (P-158).
// Covering test: test/pr215-old-texts.test.ts.
import type { ISODate } from '../../../core/lib/dates';
import { oldWarned } from '../../../core/excel-in/cellMapOld';

const shown = new Set<string>();

/**
 * The warnings without the old-cells warning when `form` already showed it for `date`; the first time they are returned as
 * they are and the pair is remembered.
 */
export function oldOnce(form: string, date: ISODate, warnings: string[]): string[] {
  const key = form + '|' + date;
  const had = shown.has(key);
  if (warnings.some(oldWarned)) shown.add(key);
  return had ? warnings.filter((w) => !oldWarned(w)) : warnings;
}
