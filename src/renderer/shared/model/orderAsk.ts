// «Στείλε ως εντολή…»: how the store of one office below asks the screen for the order dialog (L3.5c).
//
// Purpose: `OrderAsk` (the command the screen ran and the office it is for), `askOrder` (the store calls it and WAITS for the
//   answer) and `onOrder` (the host in app/ listens and answers with `resolve`).
// Does NOT: draw the dialog (features/order-send) or send the order (the dialog calls `orgOrder`).
// Owner layer: renderer/shared/model. Why: the store is built above every provider, so it cannot read a context; a window
//   event is the link (no module state), like `proposeAsk.ts`.
// Covering test: test/levels-scope-orders.test.ts.
import type { Command } from '../../../shared/commands';
import type { AppState } from '../../../shared/domain';

/** What the dialog needs; `resolve(state)` = sent (the screen sees a success), `resolve(null)` = «Άκυρο». */
export interface OrderAsk {
  cmd: Command;
  office: { id: string; name: string };
  /** The copy as the screen shows it: the answer of a sent order (the copy does not change until the next package). */
  copy: AppState;
  resolve: (state: AppState | null) => void;
}

/** The name of the window event. */
export const ORDER_EVENT = 'grafeio:order';

/** Asks the host to open the order dialog; the promise ends when the dialog answers. */
export function askOrder(ask: Omit<OrderAsk, 'resolve'>): Promise<AppState | null> {
  return new Promise((resolve) => {
    window.dispatchEvent(new CustomEvent<OrderAsk>(ORDER_EVENT, { detail: { ...ask, resolve } }));
  });
}

/** Listens for `askOrder`; returns the function that stops listening. */
export function onOrder(fn: (ask: OrderAsk) => void): () => void {
  const on = (e: Event) => fn((e as CustomEvent<OrderAsk>).detail);
  window.addEventListener(ORDER_EVENT, on);
  return () => window.removeEventListener(ORDER_EVENT, on);
}
