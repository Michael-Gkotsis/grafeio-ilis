// Reads the filters, the hidden rows and the day of a table definition that came from the screen.
//
// Purpose: `readFilters` = the checked `who`, `rows`, `hide` and `day`, or a Greek error. Never throws.
// Does NOT: check that the columns exist or fit (filter.ts does, per state).
// Owner layer: core/tableview (pure).
// Why: a filter that cannot be read is an error, never dropped: the table would show more than the user asked for.
// Covering test: test/tableview-filter.test.ts.
import type { Cond, RowSpec, TableDef } from './types';

const MAX_GROUPS = 8;
const MAX_CONDS = 8;
/** Room for every soldier of an office in the filter «Στρατιώτης». */
export const MAX_VALUES = 500;
const MAX_HIDDEN = 500;
const MAX_NUMBER = 1e6;
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const BAD = 'Τα φίλτρα του πίνακα δεν διαβάζονται';
const MANY = 'Τα φίλτρα του πίνακα είναι πάρα πολλά';

const isText = (x: unknown): x is string => typeof x === 'string';

/** A limit: a number, or a day for a date column. */
const isLimit = (v: unknown): v is number | string =>
  isText(v) ? DAY.test(v) : typeof v === 'number' && Math.abs(v) <= MAX_NUMBER;

/** One condition; null = an empty list of values (left out); a string = the error. */
function readCond(x: unknown, ofRows: boolean): Cond | null | string {
  if (!x || typeof x !== 'object') return BAD;
  const { f, op, v } = x as { f?: unknown; op?: unknown; v?: unknown };
  if (!isText(f)) return BAD;
  if (op === 'min' || op === 'max') return isLimit(v) ? { f, op, v } : BAD;
  if (ofRows) return BAD;
  if (op === 'yes' || op === 'no') return { f, op };
  if ((op !== 'is' && op !== 'not') || !Array.isArray(v) || !v.every(isText)) return BAD;
  if (v.length > MAX_VALUES) return MANY;
  return v.length ? { f, op, v: [...v] } : null;
}

/** The groups of conditions; empty groups are left out. */
function readGroups(x: unknown, ofRows: boolean): Cond[][] | string {
  if (x === undefined) return [];
  if (!Array.isArray(x) || !x.every(Array.isArray)) return BAD;
  if (x.length > MAX_GROUPS || x.some((g: unknown[]) => g.length > MAX_CONDS)) return MANY;
  const groups = (x as unknown[][]).map((g) => g.map((c) => readCond(c, ofRows)));
  const error = groups.flat().find((c): c is string => typeof c === 'string');
  if (error) return error;
  return groups.map((g) => g.filter((c): c is Cond => c !== null)).filter((g) => g.length);
}

/** The checked `who`, `rows` (not for person rows), `hide` and `day` of a definition, or the error. */
export function readFilters(
  x: Record<string, unknown>,
  by: RowSpec['by'],
): Pick<TableDef, 'who' | 'rows' | 'hide' | 'day'> | string {
  const who = readGroups(x.who, false);
  if (typeof who === 'string') return who;
  const rows = by === 'person' || by === 'thing' ? [] : readGroups(x.rows, true);
  if (typeof rows === 'string') return rows;
  const hide = x.hide === undefined ? [] : x.hide;
  if (!Array.isArray(hide) || !hide.every(isText)) return 'Οι κρυφές γραμμές δεν διαβάζονται';
  if (hide.length > MAX_HIDDEN) return 'Οι κρυφές γραμμές είναι πάνω από ' + MAX_HIDDEN;
  const day = x.day;
  if (day !== undefined && !(isText(day) && DAY.test(day))) return 'Η μέρα του πίνακα δεν διαβάζεται';
  return {
    ...(who.length ? { who } : {}),
    ...(rows.length ? { rows } : {}),
    ...(hide.length ? { hide: [...hide] } : {}),
    ...(day ? { day } : {}),
  };
}
