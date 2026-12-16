// «Στείλε ως πρόταση…»: how a refused command asks the screen for the proposal dialog (L3.4).
//
// Purpose: `ProposeAsk` (the command the store tried, main's refusal text and the owner desk), `askPropose` (the store calls it
//   from the toast button) and `onPropose` (the host in app/ listens).
// Does NOT: draw the dialog (features/propose) or run the proposal (the dialog sends the command `propose`).
// Owner layer: renderer/shared/model. Why: the store is built above every provider, so it cannot read a context; a window event
//   is the link (no module state).
// Covering test: test/levels-proposals-ui.test.ts.
import type { Command } from '../../../shared/commands';

/** What the dialog needs: the same command, the refusal main gave and the desk that can say yes. */
export interface ProposeAsk {
  cmd: Command;
  /** The text of the refusal («Αυτό το αλλάζει το 3ο Γραφείο.»), or the result text of a cut command. */
  error: string;
  to: { id: string; name: string };
}

/** The name of the window event. */
export const PROPOSE_EVENT = 'grafeio:propose';

/** Asks the host to open the proposal dialog. */
export const askPropose = (ask: ProposeAsk): void => {
  window.dispatchEvent(new CustomEvent<ProposeAsk>(PROPOSE_EVENT, { detail: ask }));
};

/** Listens for `askPropose`; returns the function that stops listening. */
export function onPropose(fn: (ask: ProposeAsk) => void): () => void {
  const on = (e: Event) => fn((e as CustomEvent<ProposeAsk>).detail);
  window.addEventListener(PROPOSE_EVENT, on);
  return () => window.removeEventListener(PROPOSE_EVENT, on);
}
