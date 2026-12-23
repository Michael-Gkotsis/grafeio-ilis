// Reads the own rows of a table definition that came from the screen or a saved view.
//
// Purpose: `readOwnRows` = the checked own rows or a Greek error. Never throws.
// Does NOT: check that the rows of the table exist (make.ts names the missing ones).
// Owner layer: core/tableview/ownrow (pure).
// Why: the formula is read and limited by the reader of own columns; anything this version does not know is an error.
// Covering test: test/tableview-own-row.test.ts.
import { termError } from '../own/read';
import { MAX_NAME, MAX_SAY, type Term } from '../own/types';
import { colsIn, holds, partsOf } from '../own/walk';
import { addsRows, isRowId, MAX_OWN_ROWS, type OwnRow, type OwnRowKind } from './types';

const BAD = 'Οι δικές σου γραμμές δεν διαβάζονται';
const SHAPE = 'Ο τύπος μιας δικής σου γραμμής δεν διαβάζεται. Ίσως τον έφτιαξε νεότερη έκδοση της εφαρμογής';
const SPECIAL =
  'Το «% του συνόλου», ο «Μέσος όρος όλων», το «Τρέχον άθροισμα» και η «Θέση στη σειρά» δεν μπαίνουν σε δική σου γραμμή';
const ROW_IN_ROW = 'Μια δική σου γραμμή δεν μπαίνει σε άλλη δική σου γραμμή';
const NO_ROW = 'Μια δική σου γραμμή θέλει τουλάχιστον μία γραμμή του πίνακα';
const TWICE = 'Η ίδια γραμμή είναι δύο φορές στο άθροισμα';

const ID = /^row:[a-z0-9]{6,}$/;
const KINDS: OwnRowKind[] = ['sum', 'mean', 'diff', 'pct', 'max', 'free'];
const KEYS = ['id', 'name', 'kind', 'f', 'say'];

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

const isCol = (f: Term) => f.t === 'col';

/** Does the formula have the shape of its kind? */
function fits(kind: OwnRowKind, f: Term): boolean {
  if (kind === 'sum') return addsRows({ kind, f });
  if (kind === 'mean' || kind === 'max') return f.t === 'mean' && f.l.every(isCol);
  if (kind === 'diff' || kind === 'pct')
    return f.t === 'op' && f.op === (kind === 'diff' ? 'minus' : 'div') && partsOf(f).every(isCol);
  return true;
}

/** Every time a row is named, in order. */
const named = (f: Term): string[] => (f.t === 'col' ? [f.id] : partsOf(f).flatMap(named));

function formulaError(kind: OwnRowKind, x: unknown): string {
  const error = termError(x);
  // the same words as for an own column, about a row
  if (error) return error.replace('στήλης', 'γραμμής');
  const f = x as Term;
  if ((['share', 'avgAll', 'run', 'rank'] as const).some((t) => holds(f, t))) return SPECIAL;
  if (colsIn(f).some(isRowId)) return ROW_IN_ROW;
  if (!colsIn(f).length) return NO_ROW;
  if (!fits(kind, f)) return SHAPE;
  return addsRows({ kind, f }) && named(f).length > colsIn(f).length ? TWICE : '';
}

function ownRow(x: unknown): OwnRow | string {
  if (!isObj(x)) return BAD;
  if (!Object.keys(x).every((k) => KEYS.includes(k))) return SHAPE;
  const { id, name, kind, f, say } = x;
  if (typeof id !== 'string' || !ID.test(id)) return BAD;
  if (typeof name !== 'string' || !name.trim() || name.length > MAX_NAME)
    return 'Κάθε δική σου γραμμή θέλει όνομα ως ' + MAX_NAME + ' γράμματα';
  if (!KINDS.includes(kind as OwnRowKind)) return SHAPE;
  if (say !== undefined && (typeof say !== 'string' || say.length > MAX_SAY))
    return 'Η πρόταση μιας δικής σου γραμμής είναι ως ' + MAX_SAY + ' γράμματα';
  const error = formulaError(kind as OwnRowKind, f);
  if (error) return error;
  return { id, name, kind: kind as OwnRowKind, f: f as Term, ...(say ? { say } : {}) };
}

/** The own rows of a definition ([] when it has none), or the error. */
export function readOwnRows(x: unknown): OwnRow[] | string {
  if (x === undefined) return [];
  if (!Array.isArray(x)) return BAD;
  if (x.length > MAX_OWN_ROWS) return 'Οι δικές σου γραμμές είναι πάνω από ' + MAX_OWN_ROWS;
  const list = x.map(ownRow);
  const error = list.find((r): r is string => typeof r === 'string');
  if (error !== undefined) return error;
  const rows = list as OwnRow[];
  return new Set(rows.map((r) => r.id)).size === rows.length ? rows : BAD;
}
