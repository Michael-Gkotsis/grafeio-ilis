// Purpose: `cadreAbsKinds` / `cadreAbsOf` = the cadre statuses (basic, own, own ΗΚΑΙ columns and the eight ready leaves);
//   `ownColumnKinds` = the own ΗΚΑΙ columns («Δικές μου στήλες») that are also cadre statuses;
//   `readyCadreOf` = which of the statuses are ready leaves.
// Does NOT: draw anything or store anything. kinds.ts re-exports the two readers.
// Owner layer: core/people. Why: user report 17/12, an own column was missing from the status dropdowns.
// Covering test: test/own-col-cadre-status.test.ts, test/cadre-leave-ready.test.ts
import { CADRE_ABS } from '../model/cadreRecord';
import type { UserLists } from '../model/lists';
import { hkColsOf } from './hkRows';
import { itemKey, type ListRow, listRows } from './ranks';
import { READY_CADRE_LEAVES, type ReadyCadreLeave } from './readyItems';

// the ready kinds of `cadreAbs` show with any value: there is no border condition for the cadre
const READY = { border: false };
type Kind = [string, string, string];

/**
 * Every own ΗΚΑΙ column («Δικές μου στήλες») that no row of «Καταστάσεις στελεχών» already uses is a cadre status of its own,
 * derived at read time and never stored (user report 17/12: an own column was missing from the status dropdowns). The code is
 * the column name, like an own item. A column whose name an item already has is left out; «Απόκρυψη» of that name hides it.
 */
export function ownColumnKinds(lists: UserLists | undefined, all: boolean): [string, string, string][] {
  const own = hkColsOf(lists);
  if (!own.length) return [];
  const rows = listRows(lists, 'cadreAbs');
  const names = new Set(rows.map((r) => itemKey(r.name)));
  const cols = new Set(rows.map((r) => r.col).filter(Boolean));
  const hidden = new Set((lists?.cadreAbs?.hide || []).map(itemKey));
  return own
    .filter((x) => !cols.has(x.key) && !names.has(itemKey(x.name)) && (all || !hidden.has(itemKey(x.name))))
    .map((x) => [x.name, x.name, x.key] as [string, string, string]);
}

const tupleOf = (r: ListRow): Kind =>
  r.builtin ? CADRE_ABS.find((x) => x[1] === r.name)! : [r.name, r.name, r.col || ''];

/**
 * Cadre statuses (the ΗΚΑΙ columns) as [code, name, ΗΚΑΙ column]. Base ones carry their code, the user's own use the
 * name as code. The order: the basic ones, the user's own, the own ΗΚΑΙ columns, then the ready leaves (so the plan codes
 * and the choices of before do not move). all: also the hidden ones (for records that already exist).
 */
export function cadreAbsKinds(lists?: UserLists, all = false): Kind[] {
  const rows = listRows(lists, 'cadreAbs', READY).filter((r) => all || !r.hidden);
  const cols = ownColumnKinds(lists, all);
  const taken = new Set(cols.map((k) => itemKey(k[1])));
  return [
    ...rows.filter((r) => !r.ready).map(tupleOf),
    ...cols,
    ...rows.filter((r) => r.ready && !taken.has(itemKey(r.name))).map(tupleOf),
  ];
}

/** The kinds of one `lists`, by code and by name; `abs` and `cols` = the parts of `lists` they were read from. */
interface KindIndex {
  abs: unknown;
  cols: unknown;
  byCode: Map<string, Kind>;
  byName: Map<string, Kind>;
}
const NO_LISTS = {};
const kindIndex = new WeakMap<object, KindIndex>();

// kept for each `lists`: the ΗΚΑΙ counts and the 30-day line of the cadre ask for every record of every day
function indexOf(lists?: UserLists): KindIndex {
  const key = lists || NO_LISTS;
  const old = kindIndex.get(key);
  if (old && old.abs === lists?.cadreAbs && old.cols === lists?.hkCols) return old;
  // reversed: the first of two kinds with the same code or name wins
  const kinds = cadreAbsKinds(lists, true).reverse();
  const made: KindIndex = {
    abs: lists?.cadreAbs,
    cols: lists?.hkCols,
    byCode: new Map(kinds.map((k) => [k[0], k])),
    byName: new Map(kinds.map((k) => [itemKey(k[1]), k])),
  };
  kindIndex.set(key, made);
  return made;
}

/** By code, else by name: a user kind (e.g. «Πρατήριο») that later became a base one keeps its column. */
export function cadreAbsOf(kind: string, lists?: UserLists): Kind | undefined {
  const { byCode, byName } = indexOf(lists);
  const k = itemKey(kind || '');
  return byCode.get(kind) || (k ? byName.get(k) : undefined);
}

/**
 * The statuses that are ready leaves (code → the ready entry), stored copies of them too. The user's own item of the same
 * name is not one. Hidden ones are included: their records still exist.
 */
export function readyCadreOf(lists?: UserLists): Map<string, ReadyCadreLeave> {
  const rows = listRows(lists, 'cadreAbs', READY).filter((r) => r.ready);
  return new Map(
    rows.flatMap((r): [string, ReadyCadreLeave][] => {
      const x = READY_CADRE_LEAVES.find((y) => itemKey(y.item.name) === itemKey(r.name));
      return x ? [[r.name, x]] : [];
    }),
  );
}
