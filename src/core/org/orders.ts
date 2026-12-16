// «Εντολή προς τα κάτω» (L3.5a, pure): the record of a change the office above makes for an office below, and its readers.
//
// Purpose: `Order` (kv «ordersOut» of the office above), `OrderDone` (kv «ordersIn» of the office below: what happened to each
//   order), `readOrders` / `readOrdersDone` (never throw, drop junk), `pendingFor`, `pruneOrders`, `pruneDone`,
//   `MAX_ORDERS_IN_ANSWER`, `ORDERS_DONE_KEPT`.
// Does NOT: run an order (core/commands/handlers/orders.ts), write files (main/features/org/receipts.ts) or know desks.
// Owner layer: core/org (pure: no fs, no Electron, no React). It imports only the type `StoredCmd`, so `AppState` and `Answer`
//   can name these types without an import cycle.
// Why (plan, Michael 8/12, Option A): the higher office wins; the unit never writes in a company's copy. It sends an order that
//   rides down inside the answer file `.gila`; the company applies it in ONE command and says what happened in `ordersIn`,
//   which travels up with its next package. The id makes every order idempotent: a second copy of the same answer does nothing.
// Covering test: test/levels-orders.test.ts.
import { TOO_BIG, tooBig, type StoredCmd } from './proposals';

/** One order. `id` = 'o' + a random id. `at` = 'YYYY-MM-DDTHH:MM'. `text` = what the command does, from a dry run on the copy of `to`. */
export interface Order {
  id: string;
  at: string;
  to: string;
  toName: string;
  cmd: StoredCmd;
  text: string;
  why?: string;
  /** L3.7, additive: the id the two orders of ONE move between offices share («Μεταξύ γραφείων» shows one line for them). */
  move?: string;
}

/** What the office below did with one order: `ok` false = it could not be done, `why` = the Greek reason. */
export interface OrderDone {
  id: string;
  from: string;
  fromName: string;
  at: string;
  text: string;
  ok: boolean;
  why?: string;
  /** L3.5b, additive: the user closed the line in the card «Από …» (command `seenOrders`). */
  seen?: true;
}

/** The most orders one answer carries; the rest wait for the next answer. */
export const MAX_ORDERS_IN_ANSWER = 200;
/** How many orders that were confirmed stay in `ordersOut` after a save (every order not confirmed stays). */
export const ORDERS_KEPT = 200;
/** How many lines `ordersIn` keeps. */
export const ORDERS_DONE_KEPT = 300;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown): x is string => typeof x === 'string';
const AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** One order from unknown JSON, or null. Unknown properties go. */
export function readOrder(e: unknown): Order | null {
  if (!isObj(e) || !str(e.id) || !e.id || !str(e.at) || !AT.test(e.at)) return null;
  if (!str(e.to) || !e.to || !isObj(e.cmd) || !str(e.cmd.t) || !e.cmd.t) return null;
  return {
    id: e.id,
    at: e.at,
    to: e.to,
    toName: str(e.toName) ? e.toName : e.to,
    cmd: e.cmd as StoredCmd,
    text: str(e.text) ? e.text : '',
    ...(str(e.why) && e.why && { why: e.why }),
    ...(str(e.move) && e.move && { move: e.move }),
  };
}

/** The stored list of orders read safely: not a list gives []; a badly shaped entry is left out. */
export const readOrders = (x: unknown): Order[] => (Array.isArray(x) ? x.flatMap((e) => readOrder(e) ?? []) : []);

/** The stored list of results read safely (same rules). */
export function readOrdersDone(x: unknown): OrderDone[] {
  if (!Array.isArray(x)) return [];
  return x.flatMap((e): OrderDone[] => {
    if (!isObj(e) || !str(e.id) || !e.id || !str(e.from) || !e.from || !str(e.at) || !AT.test(e.at)) return [];
    if (typeof e.ok !== 'boolean') return [];
    return [
      {
        id: e.id,
        from: e.from,
        fromName: str(e.fromName) ? e.fromName : e.from,
        at: e.at,
        text: str(e.text) ? e.text : '',
        ok: e.ok,
        ...(str(e.why) && e.why && { why: e.why }),
        ...(e.seen === true && { seen: true as const }),
      },
    ];
  });
}

type Has = { ordersOut?: readonly Order[] };

/** The orders to `childId` whose id is not in `done`, oldest first (same time: the order they were made). */
export function pendingFor(orders: readonly Order[], childId: string, done: readonly string[]): Order[] {
  const seen = new Set(done);
  return orders
    .map((o, i) => ({ o, i }))
    .filter(({ o }) => o.to === childId && !seen.has(o.id))
    .sort((a, b) => a.o.at.localeCompare(b.o.at) || a.i - b.i)
    .map(({ o }) => o);
}

/** The orders the office above made to `childId` that are not done yet (state form of `pendingFor`). */
export const pendingOf = (s: Has, childId: string, done: readonly string[]): Order[] =>
  pendingFor(s.ordersOut || [], childId, done);

/**
 * Every order not in `confirmed` stays; of the confirmed ones the newest `ORDERS_KEPT` stay. The order of the list is kept.
 * The caller says which ids the offices below confirmed (their `ordersDone`).
 */
export function pruneOrders(list: readonly Order[], confirmed: readonly string[] = []): Order[] {
  const sure = new Set(confirmed);
  const old = list.filter((o) => sure.has(o.id)).sort((a, b) => b.at.localeCompare(a.at));
  if (old.length <= ORDERS_KEPT) return [...list];
  const drop = new Set(old.slice(ORDERS_KEPT).map((o) => o.id));
  return list.filter((o) => !drop.has(o.id));
}

/** The newest `ORDERS_DONE_KEPT` lines of `ordersIn` stay (by time; the order of the list is kept). */
export function pruneDone(list: readonly OrderDone[]): OrderDone[] {
  if (list.length <= ORDERS_DONE_KEPT) return [...list];
  const drop = new Set(
    [...list]
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(ORDERS_DONE_KEPT)
      .map((d) => d.id),
  );
  return list.filter((d) => !drop.has(d.id));
}

/** The refusal of a command that is too big to ride in an answer, or null. */
export const tooBigOrder = (cmd: unknown): string | null => (tooBig(cmd) ? TOO_BIG : null);

/** The refusal of `takeOrders` when every order in the answer was done before: the caller keeps it quiet. */
export const NO_NEW_ORDER = 'Δεν ήρθε νέα εντολή.';

/** A command as stored (`{ t, ... }`), as proposals keep it. */
export type StoredCmdLike = StoredCmd;

/**
 * True when `child` needs an answer file only for its orders: it has orders not done yet, and the last answer written for it is not
 * newer than the newest of them (`answeredAt` 'YYYY-MM-DDTHH:MM:SS' against the minute of the order). Equal minutes count as due: the
 * answer is written once more, and the new `answered.at` then ends it.
 */
export function ordersDue(
  orders: readonly Order[],
  child: { id: string; ordersDone?: string[]; answered?: { at: string } },
): boolean {
  const pending = pendingFor(orders, child.id, child.ordersDone ?? []);
  if (!pending.length) return false;
  const newest = pending.map((o) => o.at).sort()[pending.length - 1];
  return !child.answered || child.answered.at.slice(0, 16) <= newest;
}
