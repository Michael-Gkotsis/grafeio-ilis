// Wait in a jsdom screen test until a condition holds, instead of a fixed number of timer ticks.
//
// Purpose: `waitUntil` lets timers, promises and React updates run in small `act` steps until the condition holds, and
//   fails with a clear message after a deadline; `mapIdle` is the condition "the «Χάρτης…» dialog is not busy".
// Does NOT: fake timers or know any screen beyond the busy texts of the cell-map dialogs.
// Owner layer: test support only.
// Why: fixed loops (N x 5 ms) passed on an idle machine and returned too early under load (the screen still said
//   «Διαβάζεται το αρχείο…»), so the next click hit a button that did not exist yet.
// Covering test: its users, test/cell-map-{grow-screen,moved-screen,rows,stop}.test.ts, test/pr213-forms-first.test.ts.
import { act } from 'react';

/**
 * Run at least one 5 ms step inside `act`, then more until `done()` is true.
 * @param what the condition in words, for the error message
 * @param ms the deadline in milliseconds (wall clock); bounded so a stuck screen never outlives its test
 */
export async function waitUntil(done: () => boolean, what: string, ms = 10000): Promise<void> {
  const end = Date.now() + ms;
  do {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
    if (done()) return;
  } while (Date.now() < end);
  throw new Error('waitUntil: ' + what + ' did not happen within ' + ms + ' ms');
}

/**
 * The «Χάρτης…» dialog (services or ΗΚΑΙ) is not busy: the file is read (no «Διαβάζεται το αρχείο…») and no busy note
 * (`.realpv__busy`: «Αλλάζει το έντυπο…» of rows and «Πρόσθεσε στο έντυπο», «Γεμίζει…» of the trial) is shown.
 */
export const mapIdle = (): boolean =>
  !document.body.querySelector('.realpv__busy') && !(document.body.textContent || '').includes('Διαβάζεται το αρχείο…');
