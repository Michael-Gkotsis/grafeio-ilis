// The shapes of the order commands (L3.5a), part of the `Command` union in types.ts.
//
// Purpose: `OrderCmd` = `sendOrder`, `cancelOrder` (the office above) and `takeOrders` (the office below).
// Does NOT: contain logic (handlers/orders.ts). `cmd` is typed `StoredCmd` so this file does not import types.ts (import cycle).
// Owner layer: core/commands (pure). Why: types.ts is at its size limit.
// Covering test: test/levels-orders.test.ts.
import type { Order } from '../org/orders';
import type { StoredCmd } from '../org/proposals';

/**
 * `sendOrder`: main gave `text` from a dry run on the copy of the office `to`; `done` = ids of orders the offices below confirmed
 * (they are pruned). `cancelOrder`: takes an order back. `takeOrders`: the office below runs the orders it has not seen (`from` =
 * the office above); one result, one undo.
 */
export type OrderCmd =
  | { t: 'sendOrder'; to: string; toName: string; cmd: StoredCmd; text: string; why?: string; done?: string[] }
  | { t: 'cancelOrder'; id: string; done?: string[] }
  | { t: 'takeOrders'; from: string; fromName: string; orders: Order[] };
