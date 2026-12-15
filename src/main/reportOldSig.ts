// An old name under a signature of a form on the user's own Excel: clear it when the user said so, else warn once.
//
// Purpose: `dropOldSigners` (called by `fillReport` after every sheet is filled).
// Does NOT: find the names (`core/reports/oldSigners.ts`), ask the user (the form page) or write a form of the unit.
// Owner layer: main (architecture). Only the output copy is changed; the file of the user never is.
// Why: P-187: two commanders signed one paper. The paper changes only when the answer is `empty` («Άδειο κελί»).
// Covering test: test/pr225-old-signers.test.ts.
import type { AppState } from '../core/model/state';
import { currentNames } from '../core/reports/oldSigNames';
import { oldSigPlan, oldSigWarning, oldSigners } from '../core/reports/oldSigners';
import type { Report } from '../shared/reports';
import { colName, type Workbook } from './xlsx';

/**
 * Clears the old names the user answered `empty` to, in every sheet of `names`, and adds ONE warning to `warnings` for
 * the ones with no answer. Returns how many cells were cleared.
 */
export async function dropOldSigners(
  wb: Workbook,
  names: string[],
  r: Pick<Report, 'sigs' | 'oldSig'>,
  s: Pick<AppState, 'settings'>,
  warnings: string[],
): Promise<number> {
  const current = currentNames(s.settings, r);
  let cleared = 0;
  let waiting = 0;
  for (const name of names) {
    const found = oldSigners(await wb.values(name, 400, 40), current);
    if (!found.length) continue;
    const plan = oldSigPlan(found, r.oldSig);
    waiting += plan.waiting.length;
    const ws = await wb.sheet(name);
    for (const x of plan.clear) {
      ws.set(colName(x.col + 1) + (x.row + 1), null);
      cleared++;
    }
  }
  if (waiting) warnings.push(oldSigWarning(waiting));
  return cleared;
}

/** The person names under a signature title in the first rows of a sheet, one for each name (for the form page). */
export const sigNamesOf = (rows: (unknown[] | undefined)[]): { text: string; key: string }[] => [
  ...new Map(oldSigners(rows, []).map((x) => [x.key, { text: x.text, key: x.key }])).values(),
];

/** Clears the old names the user answered `empty` to (P-187), then saves the output copy as `fillReport` always did. */
export async function saveClean(
  wb: Workbook,
  names: string[],
  r: Pick<Report, 'sigs' | 'oldSig'>,
  s: Pick<AppState, 'settings'>,
  warnings: string[],
): Promise<Buffer> {
  await dropOldSigners(wb, names, r, s, warnings);
  return wb.save({ lowerOrd: true });
}
