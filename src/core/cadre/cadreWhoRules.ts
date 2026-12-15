// «Σ.Ι. και καταστάσεις» of the cadre (PA.6a): which Σ.Ι. and which status may do which cadre service. Pure rules.
//
// Purpose: `readCadreWho` (the saved `Settings.cadreWho`, junk dropped), the rows of the two tables (`cadreSiRows`,
//   `cadreStRows`), the answers (`siDoes`, `stDoes`, `siBlock`) and the changes (`setCell`, `setAll`, `resetTable`).
// Does NOT: write anything (command `setCadreWho`), draw anything or touch the soldiers' Σ.Ι. table.
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: Michael 15/12 (mockup B15, question 11): optional. A member with no Σ.Ι. and a store with no `cadreWho` behave EXACTLY as
//   before; the store keeps only the cells that differ from the default, so «Όπως τα έφερε η εφαρμογή» is an empty store.
// @decision Michael 15/12: default Σ.Ι. × service = «Ναι»; default status × service = «Ναι» only for the ΗΚΑΙ column 'yp'.
// Covering test: test/pa6-cadre-si-core.test.ts.
import { siCombos } from '../people/si';
import { cadreAbsKinds } from '../people/kinds';
import { groupOfCol } from './cadre';
import type { Cadre, CadreService, CadreWho } from '../model/cadreRecord';
import type { UserLists } from '../model/lists';
import type { AppState } from '../model/state';

type Table = Record<string, Record<string, boolean>>;
type Part = 'si' | 'st';

/** One row of a table: the key it is stored under and the words on the screen. */
export interface WhoRow {
  key: string;
  label: string;
  /** The ΗΚΑΙ column of a status row ('' for a Σ.Ι. row): it decides the default of its cells. */
  col: string;
}

/** The default of a status cell: «Ναι» only for the ΗΚΑΙ column 'yp' (a status that never stopped a duty). */
export const stDefault = (col: string): boolean => col === 'yp';

const cleanTable = (raw: unknown): Table | undefined => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Table = {};
  for (const [k, row] of Object.entries(raw as Record<string, unknown>)) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
    const cells = Object.fromEntries(
      Object.entries(row as Record<string, unknown>).filter((e): e is [string, boolean] => typeof e[1] === 'boolean'),
    );
    if (Object.keys(cells).length) out[k] = cells;
  }
  return Object.keys(out).length ? out : undefined;
};

/** `Settings.cadreWho` with junk dropped; never throws. Missing or empty = `undefined`. Not cached: a missing value is the fast path. */
export function readCadreWho(raw: unknown): CadreWho | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const si = cleanTable(r.si);
  const st = cleanTable(r.st);
  return si || st ? { ...(si ? { si } : {}), ...(st ? { st } : {}) } : undefined;
}

/** The Σ.Ι. rows of the soldiers' table (each base and its sub-kinds, with the user's additions). */
export const cadreSiRows = (lists?: UserLists): WhoRow[] =>
  siCombos(lists?.si).map((l) => ({ key: l, label: l, col: '' }));

/**
 * The status rows: kinds whose ΗΚΑΙ column is NOT 'yp' and not an absent column (an absence stays a block on every service).
 * Key = the code of the kind, as `CadreAbs.kind` stores it.
 */
export const cadreStRows = (lists?: UserLists): WhoRow[] =>
  cadreAbsKinds(lists)
    .filter(([, , col]) => col !== 'yp' && groupOfCol(col, lists) !== 'apo')
    .map(([code, name, col]) => ({ key: code, label: name, col }));

/** Does a member with Σ.Ι. `label` do service `svc`? Default «Ναι». */
export function siDoes(s: Pick<AppState, 'settings'>, label: string, svc: string): boolean {
  const w = s.settings.cadreWho?.si;
  if (!w) return true;
  const v = w[label]?.[svc]; // a junk value is not a boolean: the default
  return typeof v === 'boolean' ? v : true;
}

/** Does a member with status `kind` (ΗΚΑΙ column `col`) do service `svc`? Default: only when `col` is 'yp'. */
export function stDoes(s: Pick<AppState, 'settings'>, kind: string, col: string, svc: string): boolean {
  const w = s.settings.cadreWho?.st;
  if (!w) return stDefault(col);
  const v = w[kind]?.[svc];
  return typeof v === 'boolean' ? v : stDefault(col);
}

/** The reason text when the Σ.Ι. of `c` stops service `svc`, else null (no Σ.Ι. = null). */
export function siBlock(s: Pick<AppState, 'settings'>, c: Cadre, svc: CadreService): string | null {
  const label = c.si?.trim();
  if (!label || siDoes(s, label, svc.id)) return null;
  return 'Δεν κάνει ' + svc.short + ' (Σ.Ι. ' + label + ')';
}

const cleanedNext = (w: CadreWho | undefined): CadreWho | undefined => readCadreWho(w);

/** The default of one cell of `part`: Σ.Ι. «Ναι»; status by its column. */
const defaultOf = (part: Part, col: string): boolean => (part === 'si' ? true : stDefault(col));

/**
 * The next `cadreWho` after one cell of `part` / row `key` / service `svc` got `value`. A cell equal to its default is not stored;
 * empty rows and tables are dropped; `undefined` when nothing is left.
 * @param col - the ΗΚΑΙ column of a status row (ignored for Σ.Ι.)
 */
export function setCell(
  cur: CadreWho | undefined,
  part: Part,
  key: string,
  svc: string,
  value: boolean,
  col = '',
): CadreWho | undefined {
  const table: Table = { ...(cur?.[part] || {}) };
  const row = { ...(table[key] || {}) };
  if (value === defaultOf(part, col)) delete row[svc];
  else row[svc] = value;
  if (Object.keys(row).length) table[key] = row;
  else delete table[key];
  return cleanedNext({ ...cur, [part]: table });
}

/** Every cell of `part` for `rows` × `svcs` gets `value` (the buttons «Όλες «Ναι»»). Default-equal cells are not stored. */
export function setAll(
  cur: CadreWho | undefined,
  part: Part,
  rows: WhoRow[],
  svcs: string[],
  value: boolean,
): CadreWho | undefined {
  return rows.reduce((acc, r) => svcs.reduce((a, v) => setCell(a, part, r.key, v, value, r.col), acc), cur);
}

/** Table `part` as the app made it: its stored cells go. */
export function resetTable(cur: CadreWho | undefined, part: Part): CadreWho | undefined {
  const { [part]: _gone, ...rest } = cur || {};
  return cleanedNext(rest);
}
