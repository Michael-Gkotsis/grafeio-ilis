// «Κωλυόμενος» (prevented) columns of the «ΗΚΑΙ» and the column a status counts in.
//
// Purpose: KOL_COLS (the columns a prevented declaration can choose), the «no column» marker, and the readers
//   kolColOf / kolHk / kolColName; STEP_COL, the one-line switch for «ΣΤΕΠ».
// Does NOT: compute who is prevented on a day (core/duty, rules.ts kolView today).
// Owner layer: core/model (no fs, no Electron, no React).
// Why: statuses (status.ts) and the «ΗΚΑΙ» both name these columns; keeping them below both avoids a type cycle.
// Covering tests: test/kolyomenoi.test.ts, test/hkai.test.ts.
import { CADRE_ABS } from './cadreRecord';

/** «ΗΚΑΙ» prevented-columns chosen by the declaration of a prevented person: the first seven of CADRE_ABS. */
export const KOL_COLS: [string, string][] = CADRE_ABS.slice(0, 7).map(([k, l]) => [k, k === 'yp' ? 'Υπηρεσία' : l]);
export const KOL_DEFAULT_COL = 'yp';
/**
 * «No column» (Michael, 29/10: the «ΗΚΑΙ» column is optional): hkCol '-' = prevented in the strength and in «Σήμερα»,
 * but in no prevented column of the «ΗΚΑΙ». Old declarations (hkCol missing) stay in «Υπηρεσία» as always.
 */
export const KOL_NO_COL = '-';
/** The own ΗΚΑΙ columns of the unit (`UserLists.hkCols`), as far as this file needs them. */
type OwnCols = { hkCols?: { key: string; name: string; grp: string; short?: string }[]; stepCol?: string };
/** Is `k` an own prevented column (group 'kol') that is still in the settings? */
const ownKol = (k: string | undefined, lists?: OwnCols | null) =>
  !!k && !!lists?.hkCols?.some((x) => x.key === k && x.grp === 'kol' && x.name?.trim());
/**
 * The «ΗΚΑΙ» column of a prevented person (invalid or missing: «Υπηρεσία»; '-' = none). An own prevented column
 * (`lists.hkCols`) is accepted while it exists.
 */
export const kolColOf = (s: { hkCol?: string }, lists?: OwnCols | null): string =>
  s.hkCol === KOL_NO_COL
    ? KOL_NO_COL
    : KOL_COLS.some((x) => x[0] === s.hkCol) || ownKol(s.hkCol, lists)
      ? s.hkCol!
      : KOL_DEFAULT_COL;
/** The «ΗΚΑΙ» column that really counts, null when he is in none. */
export const kolHk = (s: { hkCol?: string }, lists?: OwnCols | null): string | null => {
  const c = kolColOf(s, lists);
  return c === KOL_NO_COL ? null : c;
};
/** Screen name of a column key. */
export const kolColName = (k: string, lists?: OwnCols | null): string =>
  k === KOL_NO_COL
    ? 'χωρίς στήλη ΗΚΑΙ'
    : KOL_COLS.find((x) => x[0] === k)?.[1] || lists?.hkCols?.find((x) => x.key === k)?.name || k;
/** The prevented columns a declaration can choose: the base ones and the own ones. */
export const kolColsOf = (lists?: OwnCols | null): [string, string][] => [
  ...KOL_COLS,
  ...(lists?.hkCols || []).filter((x) => ownKol(x.key, lists)).map((x) => [x.key, x.name] as [string, string]),
];
/**
 * The «ΗΚΑΙ» column for anyone with «ΣΤΕΠ» (Michael, 29/10: prevented automatically, «πουθενά» for now).
 * null = counts in no column (only in the strength and in «Σήμερα»); a key of KOL_COLS ('ey', 'yp'…) = goes into that
 * «ΗΚΑΙ» column as prevented. One line to change.
 */
export const STEP_COL = null as string | null;
/**
 * «Στήλη ΗΚΑΙ για ΣΤΕΠ» (`lists.stepCol`): a key of the prevented columns (base or own). Missing or invalid (the column
 * was deleted) = `dflt` (now nowhere).
 * @decision Michael 18/11
 */
export const stepColOf = (lists?: OwnCols | null, dflt: string | null = STEP_COL): string | null => {
  const c = lists?.stepCol;
  return c && kolColsOf(lists).some((x) => x[0] === c) ? c : dflt;
};
