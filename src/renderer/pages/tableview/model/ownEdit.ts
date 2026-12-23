// The changes of a table that concern its own columns.
//
// Purpose: `saveOwn`, `deleteOwn`, `otherOwns` (own columns of other views that fit this table) and `copyOwn`.
// Does NOT: make a formula (ownDraft.ts) or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: an own column lives in the definition; taking it out must also take it out of the columns, sort and bars.
// Covering test: test/tableview-own-draft.test.ts.
import {
  holds,
  isOwnId,
  MAX_COLS,
  MAX_OWN_COLS,
  ownError,
  textsOf,
  type OwnCol,
  type TableDef,
} from '../../../../core/tableview';
import type { AppState } from '../../../../shared/domain';
import { dropCol, setSort, setThen } from './edit';
import type { PageView } from './savedViews';

/** A running total: it has no order of its own, the engine never sorts by it. */
export const isRunning = (def: TableDef, id: string): boolean =>
  !!def.own?.some((c) => c.id === id && holds(c.f, 'run'));

/** A new id for an own column. */
export const newOwnId = (): string => 'own:' + Math.random().toString(36).slice(2, 10).padEnd(8, '0');

function withoutSort(def: TableDef, id: string): TableDef {
  const d = def.sort?.col === id ? setSort(def, def.then?.col === id ? undefined : def.then) : def;
  return d.then?.col === id ? setThen(d, undefined) : d;
}

/** Puts an own column in the table: a new one is shown last, a changed one stays where it is. */
export function saveOwn(def: TableDef, col: OwnCol): TableDef {
  const old = def.own ?? [];
  const has = old.some((c) => c.id === col.id);
  if (!has && old.length >= MAX_OWN_COLS) return def;
  const own = has ? old.map((c) => (c.id === col.id ? col : c)) : [...old, col];
  const cols = def.cols.includes(col.id) || def.cols.length >= MAX_COLS ? def.cols : [...def.cols, col.id];
  const next = { ...def, own, cols };
  return holds(col.f, 'run') ? withoutSort(next, col.id) : next;
}

/** Takes an own column out of the table; it cannot go when it is the only column shown. */
export function deleteOwn(def: TableDef, id: string): TableDef {
  const out = def.cols.includes(id) ? dropCol(def, id) : def;
  if (out.cols.includes(id)) return def;
  const own = out.own?.filter((c) => c.id !== id);
  if (own?.length) return { ...out, own };
  const { own: _own, ...rest } = out;
  return rest;
}

/** Two own columns that are the same to the user: the same id, or the same name and formula. */
const same = (a: OwnCol, b: OwnCol): boolean =>
  a.id === b.id || (a.name === b.name && JSON.stringify(a.f) === JSON.stringify(b.f));

/** The own columns of the other views of this office that this table can show. */
export function otherOwns(s: AppState, def: TableDef, views: readonly PageView[], allOffices: boolean): OwnCol[] {
  const all = views.filter((v) => v.section === 'own' || v.section === 'other').flatMap((v) => v.def.own ?? []);
  if (!all.length) return [];
  const texts = textsOf(s, def);
  return all.reduce<OwnCol[]>((out, col) => {
    const taken = def.own?.some((c) => same(c, col)) || out.some((c) => same(c, col));
    if (!taken && !ownError(col, texts, def.row, allOffices, def.count)) out.push(col);
    return out;
  }, []);
}

/** Copies the own column of another view into this table and shows it; a taken id becomes a new one. */
export function copyOwn(def: TableDef, col: OwnCol): TableDef {
  const taken = def.own?.some((c) => c.id === col.id) || !isOwnId(col.id);
  return saveOwn(def, taken ? { ...col, id: newOwnId() } : col);
}
