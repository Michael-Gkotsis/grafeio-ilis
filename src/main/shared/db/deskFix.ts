// The numbers of the correction rows the main desk wrote in its journal (improvement 1).
//
// Purpose: `noteFix` (the next `n` rows of the journal are corrections), `fixNumbers` (those still in the journal).
// Does NOT: write a journal row (remoteApply.ts does).
// Owner layer: main (architecture), `shared/db`. No Electron.
// Why: a correction says again what main already had, so it is not a change of a person and never makes a clash.
// Covering test: test/levels-desk-clash.test.ts.
import type { Database } from 'sql.js';
import { getMeta, journalHead, setMeta } from './journal';

/** The `meta` key. */
export const FIX_KEY = 'dfix';

/** The correction numbers kept. */
export function fixNumbers(db: Database): Set<number> {
  return new Set(JSON.parse(getMeta(db, FIX_KEY) ?? '[]') as number[]);
}

/** Marks the `count` numbers the journal gives next. Call right before `journalRows`, in the same transaction. */
export function noteFix(db: Database, count: number): void {
  const head = journalHead(db);
  const kept = [...fixNumbers(db)].filter((n) => n >= head.first);
  const more = Array.from({ length: count }, (_, i) => head.next + i);
  setMeta(db, FIX_KEY, JSON.stringify([...kept, ...more]));
}
