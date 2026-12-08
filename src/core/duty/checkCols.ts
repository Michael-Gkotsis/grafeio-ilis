// «Έλεγχος υπηρεσιών»: which duty columns show, in the list, in the screen grid and in the Excel.
//
// Purpose: `checkColsOf` (the two options of `settings.checkCols`), `checkFormsOf` (which forms give columns at one
//   place), `checkOwnCols` (the user's own duties with a column of their own) and `checkOwnOf` (block id → column name).
// Does NOT: count the duties (core/cadre/checkRoster.ts `checkRow`) or draw the columns (the Excel in
//   main/excelCheck.ts, the grid in renderer/shared/lib/sheets/check.ts, the list in pages/guard).
// Owner layer: core/duty (pure: no fs, no Electron, no React).
// Why: @decision Michael 1/12 (main #426): «Μόνο όσες έχουν υπηρεσίες τον μήνα» and «Έντυπο: Αυτό που ισχύει / Όλα τα
//   έντυπα». Nothing chosen = each place keeps its old default (list: the form in use, Excel: all forms, screen grid:
//   only Θ, Μ, ΛΥ), so the Excel is the same file as before.
// Covering test: test/elegxos-plegma-kodikoi.test.ts.
import { norm } from '../lib/text';
import type { BlockDef, DutyKind } from '../model/duty';
import type { Settings } from '../model/settings';
import { blocksOf, everyBlock } from '../model/settingsAccess';

/** Where the columns show. */
export type CheckPlace = 'list' | 'grid' | 'excel';
/** Which forms give own-duty columns: the form in use, all forms, or none. */
export type CheckFormsUse = 'active' | 'all' | 'none';
const BASE_KINDS: DutyKind[] = ['th', 'mg', 'ly'];

/** The two options; missing = off / not chosen. */
export const checkColsOf = (st: Pick<Settings, 'checkCols'>): { onlyUsed: boolean; forms?: 'active' | 'all' } => ({
  onlyUsed: !!st.checkCols?.onlyUsed,
  forms: st.checkCols?.forms,
});

/** The forms of one place: the choice, else the old default of that place. */
export const checkFormsOf = (st: Pick<Settings, 'checkCols'>, place: CheckPlace): CheckFormsUse =>
  st.checkCols?.forms || (place === 'list' ? 'active' : place === 'excel' ? 'all' : 'none');

// A new version of a duty (BlockDef.of, main #433): the same column as the first one, with the name of the first one
const colName = (all: BlockDef[], b: BlockDef) => norm((b.of ? all.find((x) => x.id === b.of) || b : b).name);

/** The user's own duties with a column of their own (not Θ, Μ, ΛΥ), by name; one name in two forms = one column. */
export function checkOwnCols(st: Settings, forms: CheckFormsUse): { name: string }[] {
  if (forms === 'none') return [];
  const names = new Set<string>();
  const all = everyBlock(st);
  for (const b of forms === 'all' ? all : blocksOf(st) || [])
    if (b.custom && !BASE_KINDS.includes(b.kind)) names.add(colName(all, b));
  return [...names].map((name) => ({ name }));
}

/** Which own duty (column name) each block id is, in all forms: for the totals per own duty. */
export function checkOwnOf(st: Settings): Map<string, string> {
  const m = new Map<string, string>();
  const all = everyBlock(st);
  for (const b of all) if (b.custom && !BASE_KINDS.includes(b.kind)) m.set(b.id, colName(all, b));
  return m;
}

/** The base duty columns, in order: label and duty kind. */
export const CHECK_BASE = [
  ['Θ', 'th'],
  ['Μ', 'mg'],
  ['ΛΥ', 'ly'],
] as const;
/** The duty columns of one place: the base ones and the user's own duties (by name). */
export interface CheckCols {
  base: (typeof CHECK_BASE)[number][];
  own: string[];
}

/**
 * The duty columns of `place`: Θ, Μ, ΛΥ and the own duties of the chosen forms; with «Μόνο όσες έχουν υπηρεσίες»
 * only the columns where some row has a duty. `rows`: the totals of every person (never only the searched ones).
 */
export function checkDutyCols(
  st: Settings,
  place: CheckPlace,
  rows: { byKind: Record<string, number>; own: Record<string, number> }[],
): CheckCols {
  const { onlyUsed } = checkColsOf(st);
  return {
    base: CHECK_BASE.filter(([, k]) => !onlyUsed || rows.some((r) => r.byKind[k])),
    own: checkOwnCols(st, checkFormsOf(st, place))
      .map((x) => x.name)
      .filter((n) => !onlyUsed || rows.some((r) => r.own[n])),
  };
}
