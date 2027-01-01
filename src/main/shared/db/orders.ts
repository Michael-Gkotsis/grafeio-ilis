// Two reads of a copy of an office below, for the worker (L3.5a).
//
// Purpose: `orderTryOn` (the dry run of an order on the copy of one child: what the command would say, or the refusal) and
//   `ordersDoneOf` (the ids of the orders a copy says it did: its kv «ordersIn»).
// Does NOT: write the copy (`orderTryOn` runs the command on the state in memory; `loadMirror` opens a temp folder), put the order
//   anywhere (core/commands/handlers/orders.ts) or know about files of answers.
// Owner layer: main (architecture), `shared/db`. No Electron.
// Why: the unit makes an order while it looks at its COPY of a company. The copy must answer the same way the company's own data
//   would, so the command is dry-run on it; a command that throws or changes nothing is not sent.
// Covering test: test/levels-orders.test.ts.
import crypto from 'crypto';
import fs from 'fs';
import initSqlJs from 'sql.js';
import { apply, type Command } from '../../../shared/commands';
import type { ISODate } from '../../../shared/dates';
import { ORDERS_DONE_KEPT, readOrdersDone, tooBigOrder, type StoredCmdLike } from '../../../core/org/orders';
import { loadMirror } from './mirror';

/** The dry run on the copy of office `id`: the text the command says, or the Greek reason it cannot be an order. */
export async function orderTryOn(
  dataDir: string,
  wasm: string,
  id: string,
  cmd: StoredCmdLike,
  today: ISODate,
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const bad = tooBigOrder(cmd);
  // why: the words of `bad` speak of a «πρόταση»; many own fields with many choices can pass the size of one order
  const many = 'Είναι πολλά για μία αποστολή: διάλεξε λιγότερα και στείλε τα σε δύο φορές.';
  if (bad) return { ok: false, error: cmd.t === 'takeCommon' ? many : bad };
  const state = await loadMirror(dataDir, wasm, id);
  if (!state) return { ok: false, error: 'Δεν υπάρχει αντίγραφο αυτού του γραφείου.' };
  try {
    const r = apply(state, cmd as unknown as Command, { today, newId: () => crypto.randomUUID() });
    if (r.state === state) return { ok: false, error: 'Η αλλαγή δεν αλλάζει τίποτα.' };
    return { ok: true, text: r.text || 'Αλλαγή' };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** What a copy says about the orders: `ids` = every order it did or refused (newest `ORDERS_DONE_KEPT`), `bad` = the refused ones (newest 50). */
export interface OrdersRead {
  ids: string[];
  bad: { id: string; why: string }[];
}
const BAD_KEPT = 50;
const NOTHING: OrdersRead = { ids: [], bad: [] };

/** The lines of the kv «ordersIn» of the database file `file`; nothing for a file with no such line. */
export async function ordersDoneOf(wasm: string, file: string): Promise<OrdersRead> {
  if (!fs.existsSync(file)) return NOTHING;
  const SQL = await initSqlJs({ locateFile: () => wasm });
  const db = new SQL.Database(fs.readFileSync(file));
  try {
    const r = db.exec("SELECT value FROM kv WHERE key = 'ordersIn'");
    if (!r.length) return NOTHING;
    const lines = readOrdersDone(JSON.parse(String(r[0].values[0][0]))).slice(-ORDERS_DONE_KEPT);
    const bad = lines.filter((l) => !l.ok).map((l) => ({ id: l.id, why: l.why ?? '' }));
    return { ids: lines.map((l) => l.id), bad: bad.slice(-BAD_KEPT) };
  } catch {
    return NOTHING;
  } finally {
    db.close();
  }
}
