// Reads the own columns of a table definition that came from the screen or a saved view.
//
// Purpose: `readOwn` = the checked own columns or a Greek error; `termError` = why a formula breaks a rule. Never throw.
// Does NOT: check that the columns exist or fit the rows (fit.ts does, per state).
// Owner layer: core/tableview/own (pure).
// Why: anything this version does not know is an error, never left out: an older version must refuse a formula a newer
//   one made, not show a wrong number.
// Covering test: test/tableview-own.test.ts.
import {
  isOwnId,
  MAX_DEPTH,
  MAX_MEAN,
  MAX_NAME,
  MAX_OWN_COLS,
  MAX_SAY,
  MAX_TERM_COLS,
  MAX_TERMS,
  MAX_VALUE,
  type OwnCol,
  type Term,
} from './types';
import { colsIn } from './walk';

const BAD = 'Οι δικές σου στήλες δεν διαβάζονται';
const UNKNOWN = 'Ο τύπος μιας δικής σου στήλης δεν διαβάζεται. Ίσως τον έφτιαξε νεότερη έκδοση της εφαρμογής';
const BIG = 'Ο τύπος μιας δικής σου στήλης είναι πολύ μεγάλος';
const NESTED =
  'Το «% του συνόλου», ο «Μέσος όρος όλων», το «Τρέχον άθροισμα» και η «Θέση στη σειρά» δεν μπαίνουν το ένα μέσα στο άλλο';
const OWN_IN_OWN = 'Μια δική σου στήλη δεν μπαίνει σε άλλη δική σου στήλη';

const ID = /^own:[a-z0-9]{6,}$/;
const SIGNS = ['plus', 'minus', 'times', 'div'];
const COMPARES = ['ge', 'gt', 'le', 'lt', 'eq', 'ne'];
const KINDS = ['sum', 'diff', 'div', 'pct', 'mean', 'free'];
/** The keys each kind of term may have, besides `t`. */
const KEYS: Record<Term['t'], string[]> = {
  col: ['id'],
  num: ['v'],
  op: ['op', 'a', 'b'],
  mean: ['l'],
  share: ['of'],
  avgAll: ['of'],
  run: ['of'],
  rank: ['of', 'dir'],
  if: ['op', 'a', 'b', 'yes', 'no'],
};
const OWN_KEYS = ['id', 'name', 'kind', 'f', 'show', 'dec', 'end', 'say'];

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);
const onlyKeys = (x: Obj, keys: string[]) => Object.keys(x).every((k) => keys.includes(k));

/** Where the walk is: how deep, how many terms so far, inside «% του συνόλου» and the like. */
interface Walk {
  count: number;
  special: boolean;
}

/** The error of the values of one term (not of the terms inside it). */
function leafError(x: Obj): string {
  if (x.t === 'col') {
    if (typeof x.id !== 'string' || !x.id) return UNKNOWN;
    return isOwnId(x.id) ? OWN_IN_OWN : '';
  }
  if (x.t === 'num') {
    if (typeof x.v !== 'number' || !Number.isFinite(x.v)) return UNKNOWN;
    return Math.abs(x.v) > MAX_VALUE ? 'Ένας αριθμός του τύπου είναι πάρα πολύ μεγάλος' : '';
  }
  if (x.t === 'op') return SIGNS.includes(x.op as string) ? '' : UNKNOWN;
  if (x.t === 'if') return COMPARES.includes(x.op as string) ? '' : UNKNOWN;
  if (x.t === 'rank') return x.dir === 'up' || x.dir === 'down' ? '' : UNKNOWN;
  return '';
}

/** The terms inside one term, or null when a list is not a list of the right size. */
function childrenOf(x: Obj): unknown[] | null {
  if (x.t === 'mean') return Array.isArray(x.l) && x.l.length >= 2 && x.l.length <= MAX_MEAN ? x.l : null;
  if (x.t === 'op') return [x.a, x.b];
  if (x.t === 'if') return [x.a, x.b, x.yes, x.no];
  return x.t === 'col' || x.t === 'num' ? [] : [x.of];
}

const SPECIAL = ['share', 'avgAll', 'run', 'rank'];

function walk(x: unknown, depth: number, w: Walk): string {
  if (!isObj(x) || typeof x.t !== 'string' || !Object.keys(KEYS).includes(x.t)) return UNKNOWN;
  if (!onlyKeys(x, ['t', ...KEYS[x.t as Term['t']]])) return UNKNOWN;
  w.count += 1;
  if (depth > MAX_DEPTH || w.count > MAX_TERMS) return BIG;
  const bad = leafError(x);
  if (bad) return bad;
  const special = SPECIAL.includes(x.t);
  if (special && w.special) return NESTED;
  const children = childrenOf(x);
  if (!children) return UNKNOWN;
  const outer = w.special;
  w.special = outer || special;
  for (const c of children) {
    const error = walk(c, depth + 1, w);
    if (error) return error;
  }
  w.special = outer;
  return '';
}

/** Why `x` is not a formula this version can use, or ''. */
export function termError(x: unknown): string {
  const error = walk(x, 1, { count: 0, special: false });
  if (error) return error;
  return colsIn(x as Term).length > MAX_TERM_COLS ? BIG : '';
}

function ownCol(x: unknown): OwnCol | string {
  if (!isObj(x) || !onlyKeys(x, OWN_KEYS)) return isObj(x) ? UNKNOWN : BAD;
  const { id, name, kind, f, show, dec, end, say } = x;
  if (typeof id !== 'string' || !ID.test(id)) return BAD;
  if (typeof name !== 'string' || !name.trim() || name.length > MAX_NAME)
    return 'Κάθε δική σου στήλη θέλει όνομα ως ' + MAX_NAME + ' γράμματα';
  if (!KINDS.includes(kind as string) || (show !== 'num' && show !== 'pct')) return UNKNOWN;
  if ((dec !== 0 && dec !== 1 && dec !== 2) || (end !== 'same' && end !== 'sum' && end !== 'none')) return UNKNOWN;
  if (say !== undefined && (typeof say !== 'string' || say.length > MAX_SAY))
    return 'Η πρόταση μιας δικής σου στήλης είναι ως ' + MAX_SAY + ' γράμματα';
  const error = termError(f);
  if (error) return error;
  return { id, name, kind: kind as OwnCol['kind'], f: f as Term, show, dec, end, ...(say ? { say } : {}) };
}

/** The own columns of a definition ([] when it has none), or the error. */
export function readOwn(x: unknown): OwnCol[] | string {
  if (x === undefined) return [];
  if (!Array.isArray(x)) return BAD;
  if (x.length > MAX_OWN_COLS) return 'Οι δικές σου στήλες είναι πάνω από ' + MAX_OWN_COLS;
  const list = x.map(ownCol);
  const error = list.find((c): c is string => typeof c === 'string');
  if (error !== undefined) return error;
  const own = list as OwnCol[];
  return new Set(own.map((c) => c.id)).size === own.length ? own : BAD;
}
