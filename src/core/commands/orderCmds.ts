// The shapes of the order commands (L3.5a), part of the `Command` union in types.ts.
//
// Purpose: `OrderCmd` = `sendOrder`, `cancelOrder` (the office above), `takeOrders`, `seenOrders` (the office below) and `takeCommon`.
// Does NOT: contain logic (handlers/orders.ts). `cmd` is typed `StoredCmd` so this file does not import types.ts (import cycle).
// Owner layer: core/commands (pure). Why: types.ts is at its size limit.
// Covering test: test/levels-orders.test.ts.
import type { CommonPayload } from '../org/common';
import type { ExtPayload } from '../org/extSeats';
import type { Order } from '../org/orders';
import type { StoredCmd } from '../org/proposals';

/**
 * `sendOrder`: main gave `text` from a dry run on the copy of the office `to`; `done` = ids of orders the offices below confirmed
 * (they are pruned). `cancelOrder`: takes an order back. `takeOrders`: the office below runs the orders it has not seen (`from` =
 * the office above); one result, one undo.
 */
export type OrderCmd =
  | { t: 'sendOrder'; to: string; toName: string; cmd: StoredCmd; text: string; why?: string; move?: string; done?: string[] }
  | { t: 'cancelOrder'; id: string; done?: string[] }
  | { t: 'takeOrders'; from: string; fromName: string; orders: Order[] }
  // L3.5b: closes lines of the card «Από <office>» (ids of `ordersIn`)
  | { t: 'seenOrders'; ids: string[] }
  // L4.4: the seats of the unit held by soldiers of this office (`from` = the unit's office id); main only, from its answer; never inside an order
  | { t: 'takeExt'; from: string; fromName: string; ext: ExtPayload }
  // L3.5b: ONLY the inner command of an order (the unit's common holidays, lists and rules); `fromName` is for the history line
  | ({ t: 'takeCommon'; fromName?: string } & CommonPayload);
