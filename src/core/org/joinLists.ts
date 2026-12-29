// The lists of a joined state, and the lists of each office as the joined state names its ΗΚΑΙ columns and rows.
//
// Purpose: `listJoiner` (adds the offices' lists one by one and gives the joined lists).
// Does NOT: count anybody, or change the office's own names: an office keeps its items, ranks and kinds.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: two offices can use the same column key («u1») for two different columns. The same group and heading is one column;
//   any other meaning gets a new key, and every place of that office that names the key follows it.
//   In the joined lists (what the screens show) the same item name is one item and the first office wins: the own office,
//   then the offices in tree order. The ΗΚΑΙ count does not read them: it counts each office with its own lists, so
//   two offices that give one item name different columns are each counted as at home.
// Covering test: test/levels-joined-state.test.ts.
import type { HkColDef, HkRowDef, ListId, ListItem, UserLists } from '../model/lists';
import { HK_COL_KEY, hkColsOf, hkRowsOf } from '../people/hkRows';
import { itemKey } from '../people/ranks';

const LIST_IDS: Record<ListId, true> = {
  soldierRanks: true,
  cadreRanks: true,
  punKinds: true,
  leaveKinds: true,
  cadreAbs: true,
  medKinds: true,
  siUnarmed: true,
  weaponTypes: true,
  weaponOut: true,
  subUnits: true,
  religions: true,
  eids: true,
  moveWhys: true,
  essos: true,
  posts: true,
  roles: true,
  cadreRoles: true,
  origins: true,
  specs: true,
};
const IDS = Object.keys(LIST_IDS) as ListId[];
/** The key a column that is gone turns into: never given to a column, so every reader takes its own default. */
const GONE = 'u0';

/** One office's lists for the joined state, and how its keys and row names map. */
export interface OfficeLists {
  lists?: UserLists;
  /** A ΗΚΑΙ column key of the office → the joined key. */
  col(key: string): string;
  /** A ΗΚΑΙ row of the office → the joined spelling; null for a row the office does not have. */
  row(name: string): string | null;
}

type Cols = Map<string, HkColDef>;
const colId = (x: Pick<HkColDef, 'grp' | 'name'>): string => x.grp + ':' + itemKey(x.name);

/** The joined key of each own column of one office; new columns are put in `cols`. */
function placeCols(cols: Cols, taken: Set<string>, lists: UserLists | undefined, office: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const x of hkColsOf(lists)) {
    const id = colId(x);
    const same = cols.get(id);
    if (same) {
      map.set(x.key, same.key);
      continue;
    }
    let key = x.key;
    for (let n = 1; taken.has(key); n++) key = 'u' + n;
    taken.add(key);
    const names = new Set([...cols.values()].map((c) => itemKey(c.name)));
    const name = names.has(itemKey(x.name)) ? `${x.name} (${office})` : x.name;
    cols.set(id, { ...x, key, name });
    map.set(x.key, key);
  }
  return map;
}

/** The office's lists with the joined column keys and row names. */
function renamed(lists: UserLists, col: (k: string) => string, row: (name: string) => string): UserLists {
  const out: UserLists = { ...lists };
  const item = (x: ListItem): ListItem => ({
    ...x,
    ...(x.col && { col: col(x.col) }),
    ...(x.hk && { hk: row(x.hk) }),
  });
  for (const id of IDS) if (lists[id]?.add) out[id] = { ...lists[id], add: lists[id]!.add!.map(item) };
  if (lists.hkCols) out.hkCols = hkColsOf(lists).map((x) => ({ ...x, key: col(x.key) }));
  if (lists.hkRows)
    out.hkRows = lists.hkRows.map((x) => ({ ...x, name: row(x.name), ...(x.after && { after: row(x.after) }) }));
  if (lists.typeCols) out.typeCols = Object.fromEntries(Object.entries(lists.typeCols).map(([t, k]) => [t, col(k!)]));
  if (lists.stepCol) out.stepCol = col(lists.stepCol);
  if (lists.cadreRow) out.cadreRow = Object.fromEntries(Object.entries(lists.cadreRow).map(([k, v]) => [k, row(v)]));
  return out;
}

/** Adds the items of `more` whose name is not there yet. */
function addItems<T>(into: T[], more: T[] | undefined, name: (x: T) => string): T[] {
  const have = new Set(into.map((x) => itemKey(name(x))));
  for (const x of more ?? []) {
    const k = itemKey(name(x));
    if (have.has(k)) continue;
    have.add(k);
    into.push(x);
  }
  return into;
}

/** `first` wins over `next`, key by key; undefined when both are empty. */
const firstWins = <T extends object>(first: T | undefined, next: T | undefined): T | undefined =>
  first || next ? ({ ...next, ...first } as T) : undefined;

function unite(out: UserLists, part: UserLists): void {
  for (const id of IDS) {
    if (!part[id]?.add?.length) continue;
    out[id] = { ...out[id], add: addItems([...(out[id]?.add ?? [])], part[id]!.add, (x) => x.name) };
  }
  if (part.hkRows?.length) out.hkRows = addItems<HkRowDef>([...(out.hkRows ?? [])], part.hkRows, (x) => x.name);
  const maps = ['hkNames', 'cadreRow', 'rankSide', 'leaveText', 'planCodes', 'typeCols'] as const;
  for (const k of maps) {
    const v = firstWins<object>(out[k], part[k]);
    if (v) Object.assign(out, { [k]: v });
  }
  if (!out.stepCol && part.stepCol) out.stepCol = part.stepCol;
}

/** The own lists without what only the own office's people need; used when the own office is not counted. */
function screenOnly(lists: UserLists | undefined): UserLists {
  const out: UserLists = { ...lists };
  for (const id of IDS)
    if (out[id]?.hide) out[id] = { hide: out[id]!.hide };
    else delete out[id];
  delete out.hkCols;
  delete out.hkRows;
  delete out.typeCols;
  delete out.stepCol;
  delete out.cadreRow;
  delete out.rankSide;
  return out;
}

/**
 * @param own the lists of the own office (its settings are the base of the joined state)
 * @param counted the own office is one of the joined offices: its keys are kept as they are
 */
export function listJoiner(own: UserLists | undefined, counted: boolean) {
  const out: UserLists = counted ? { ...own } : screenOnly(own);
  const cols: Cols = new Map((counted ? hkColsOf(own) : []).map((x) => [colId(x), x]));
  // the «Χωρίς ομάδα» columns of the own office keep their keys too
  const taken = new Set((counted ? (own?.hkCols ?? []) : []).map((x) => x.key));
  const rows = new Map<string, string>();
  return {
    add(lists: UserLists | undefined, office: string, isOwn: boolean): OfficeLists {
      const map = isOwn ? new Map(hkColsOf(lists).map((x) => [x.key, x.key])) : placeCols(cols, taken, lists, office);
      const col = (k: string): string => (HK_COL_KEY.test(k) ? (map.get(k) ?? GONE) : k);
      const r = hkRowsOf(lists);
      const names = [...r.off, ...r.nco, ...r.civ];
      for (const name of names) if (!rows.has(itemKey(name))) rows.set(itemKey(name), name);
      const spelled = (name: string): string => rows.get(itemKey(name)) ?? name;
      const mine = new Set(names.map(itemKey));
      const part = lists && (isOwn ? lists : renamed(lists, col, spelled));
      if (part && !isOwn) unite(out, part);
      out.hkCols = [...(out.hkCols ?? []).filter((x) => x.grp === 'none'), ...cols.values()];
      if (!out.hkCols.length) delete out.hkCols;
      return { lists: part, col, row: (name) => (mine.has(itemKey(name)) ? spelled(name) : null) };
    },
    lists: (): UserLists | undefined => (Object.keys(out).length ? out : own),
  };
}
