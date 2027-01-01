// The record of the app state that a desk row id (`<table>|<key>`) is about: read it, or write it (improvement 1).
//
// Purpose: `recordOf` (the value now, undefined = no record) and `withRecord` (the state with another value).
// Does NOT: read the database (main/shared/db/deskValue.ts does that for the rows of a file) or judge who may write.
// Owner layer: core/org (pure: no fs, no Electron, no React).
// Why: a clash keeps its record as a row id; «Βάλε του …» and its words need the same record in the state.
// Covering test: test/levels-desk-clash.test.ts.
import type { AppState } from '../model/state';

type Bag = Record<string, unknown>;
type Entry = Bag & { id: string | number };

const TABLE_LIST: Record<string, 'people' | 'statuses' | 'requests'> = {
  person: 'people',
  status: 'statuses',
  request: 'requests',
};
const TABLE_MAP: Record<string, 'guards' | 'caps'> = { guard: 'guards', cap: 'caps' };

/** `<table>|<key>` split: a `kv` row of one entry or of one setting has a base (`notes`, `settings`) and an entry. */
export function idParts(id: string): { tbl: string; key: string; entry?: string } {
  const [tbl, key, ...rest] = id.split('|');
  return rest.length ? { tbl, key, entry: rest.join('|') } : { tbl, key };
}

const inList = (list: readonly Entry[], key: string): Entry | undefined => list.find((x) => String(x.id) === key);

const putInList = (list: readonly Entry[], key: string, value: unknown): unknown[] => {
  if (value === undefined) return list.filter((x) => String(x.id) !== key);
  return inList(list, key) ? list.map((x) => (String(x.id) === key ? value : x)) : [...list, value];
};

const putInBag = (bag: Bag, key: string, value: unknown): Bag => {
  const { [key]: _old, ...rest } = bag;
  return value === undefined ? rest : { ...bag, [key]: value };
};

/** The record of `id` in `s`, or undefined. */
export function recordOf(s: AppState, id: string): unknown {
  const { tbl, key, entry } = idParts(id);
  const state = s as unknown as Bag;
  if (TABLE_LIST[tbl]) return inList((state[TABLE_LIST[tbl]] ?? []) as Entry[], key);
  if (TABLE_MAP[tbl]) return (state[TABLE_MAP[tbl]] as Bag)[key];
  const value = state[key];
  if (entry === undefined) return value;
  return Array.isArray(value) ? inList(value as Entry[], entry) : (value as Bag | undefined)?.[entry];
}

/** `s` with the record of `id` set to `value` (undefined = the record is removed). */
export function withRecord(s: AppState, id: string, value: unknown): AppState {
  const { tbl, key, entry } = idParts(id);
  const state = s as unknown as Bag;
  const set = (field: string, v: unknown): AppState => ({ ...s, [field]: v });
  if (TABLE_LIST[tbl]) {
    const field = TABLE_LIST[tbl];
    return set(field, putInList((state[field] ?? []) as Entry[], key, value));
  }
  if (TABLE_MAP[tbl]) return set(TABLE_MAP[tbl], putInBag(state[TABLE_MAP[tbl]] as Bag, key, value));
  if (entry === undefined) return set(key, value);
  const now = state[key];
  return set(
    key,
    Array.isArray(now) ? putInList(now as Entry[], entry, value) : putInBag((now ?? {}) as Bag, entry, value),
  );
}
