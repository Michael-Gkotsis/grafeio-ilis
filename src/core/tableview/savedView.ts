// A saved view («προβολή») of the page «Αναλύσεις»: a table the user gave a name.
//
// Purpose: the `SavedView` shape (from core/model/tableView.ts), `readViews` (never throws), `viewDef`, the name and count rules, `asksEveryOffice`.
// Does NOT: run the table (the column catalogue is not imported: the commands read this file in the first chunk of the
//   renderer), save anything (handlers/tableViews.ts) or decide who sees it (core/tableview/viewShare.ts).
// Owner layer: core/tableview (pure).
// Why: the kv key `tableViews` is read by an app that may be older than the one that wrote it, so an entry this version
//   cannot read is kept exactly as it came.
// Covering test: test/tableview-views.test.ts.
import { baseColOf } from './percent/read';
import { upperKey } from '../lib/text';
import { readViewLook } from './chartLook';
import { isOwnId } from './own/types';
import { colsIn } from './own/walk';
import { readDef } from './readDef';
import { READY_VIEWS } from './ready';
import type { TableDef } from './types';
import type { SavedView } from '../model/tableView';

export type { SavedView, ViewShare } from '../model/tableView';

/** The ready view that asks every office below from the own office. */
const EVERY_READY = 'unit-today';
/** The longest name. */
export const VIEW_NAME_MAX = 60;
/** The most views this desk can make. */
export const VIEWS_MAX = 100;

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const isText = (x: unknown): x is string => typeof x === 'string' && x.trim() !== '';

function readFrom(x: unknown): SavedView['from'] {
  return isObj(x) && isText(x.office) && typeof x.name === 'string' ? { office: x.office, name: x.name } : undefined;
}

/** One entry, or null when it has no id or no name. Unknown fields and an unreadable `def` stay. */
function readView(x: unknown): SavedView | null {
  if (!isObj(x) || !isText(x.id) || !isText(x.name)) return null;
  const { desk, every, from, names, share, at, look, ...rest } = x;
  const origin = readFrom(from);
  const opens = readViewLook(look);
  return {
    ...rest,
    id: x.id,
    name: x.name,
    def: x.def,
    at: typeof at === 'string' ? at : '',
    share: share === 'desks' || share === 'down' ? share : 'mine',
    ...(isText(desk) && { desk }),
    ...(every === true && { every }),
    ...(origin && { from: origin }),
    ...(isObj(names) && { names: names as Record<string, string> }),
    ...(opens && { look: opens }),
  };
}

/** The views of a stored value or of a package from another office. Never throws; junk gives []. */
export const readViews = (x: unknown): SavedView[] =>
  Array.isArray(x)
    ? x.flatMap((v) => {
        const view = readView(v);
        return view ? [view] : [];
      })
    : [];

/** The checked table of a view; null = this version cannot read it (a newer version made it). */
export function viewDef(v: Pick<SavedView, 'def'>): TableDef | null {
  const read = readDef(v.def);
  return read.ok ? read.def : null;
}

/**
 * The columns a view names, so it can keep their names: shown, filtered by, and used by a formula (not the own
 * columns: their names are in the definition).
 */
export function viewColIds(def: TableDef): string[] {
  const filters = [...(def.who ?? []), ...(def.rows ?? [])].flat().map((c) => c.f);
  const terms = (def.own ?? []).flatMap((c) => colsIn(c.f));
  const bases = Object.values(def.pct ?? {}).flatMap((s) => baseColOf(s) ?? []);
  return [...new Set([...def.cols, ...filters, ...terms, ...bases])].filter((id) => !isOwnId(id));
}

/**
 * The shown columns that do not exist here; an own column is gone when a column of its formula is.
 * @param has - does this office have the column?
 */
export function goneViewCols(def: TableDef, has: (id: string) => boolean): string[] {
  const own = new Map((def.own ?? []).map((c) => [c.id, c]));
  return def.cols.filter((id) => {
    const col = own.get(id);
    return col ? !colsIn(col.f).every(has) : !has(id);
  });
}

/** True when a view asks every office below also from the own office. */
export const asksEveryOffice = (v: { id: string; every?: boolean }): boolean => v.id === EVERY_READY || !!v.every;

/** The views this desk counts as its own: made here, or shared by another desk. */
const seenAsOwn = (list: readonly SavedView[], desk: string): SavedView[] =>
  list.filter((v) => !v.from && ((v.desk || 'main') === desk || v.share !== 'mine'));

/**
 * Why `name` cannot be the name of a view of `desk`, or ''. `selfId` = the view that keeps or changes its name.
 */
export function viewNameProblem(name: string, list: readonly SavedView[], desk: string, selfId?: string): string {
  const clean = name.trim();
  if (!clean) return 'Δώσε ένα όνομα στην προβολή';
  if (clean.length > VIEW_NAME_MAX) return 'Το όνομα είναι ως ' + VIEW_NAME_MAX + ' γράμματα';
  const key = upperKey(clean);
  if (READY_VIEWS.some((r) => upperKey(r.name) === key)) return 'Υπάρχει έτοιμη προβολή με αυτό το όνομα';
  return seenAsOwn(list, desk).some((v) => v.id !== selfId && upperKey(v.name.trim()) === key)
    ? 'Υπάρχει ήδη προβολή με αυτό το όνομα'
    : '';
}

/** Why `desk` cannot make one more view, or ''. */
export const viewCountProblem = (list: readonly SavedView[], desk: string): string =>
  list.filter((v) => !v.from && (v.desk || 'main') === desk).length >= VIEWS_MAX
    ? 'Έχεις ήδη ' + VIEWS_MAX + ' προβολές: σβήσε μία πρώτα'
    : '';
