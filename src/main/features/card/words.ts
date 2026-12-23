// The fixed words of the personal card in main: the key of its print settings and the line of the history.
//
// Purpose: `CARD_PRINT` and `auditText`.
// Does NOT: import Electron or write anything.
// Owner layer: main (architecture), `features/card`. Why: pure, so a test reads it without Electron.
// Covering test: test/card-export-ipc.test.ts.
import { cardDoc, cardMenu, privateNames, type CardHow, type CardPick, type CardWho } from '../../../core/card';
import type { ISODate } from '../../../core/lib/dates';
import type { AppState } from '../../../core/model/state';

/** The key of the saved print settings of the card (`meta.json` printPrefs): one for every person. */
export const CARD_PRINT = 'ΑΤΟΜΙΚΗ ΚΑΡΤΕΛΑ';

const HOW: Record<CardHow, string> = { xlsx: 'Excel', pdf: 'PDF', print: 'εκτύπωση' };

/**
 * «Εξαγωγή ατομικής καρτέλας ΠΑΠΑΣ ΓΙΩΡΓΟΣ (PDF), μπήκαν και: ΑΜΚΑ, ΑΦΜ». Only the NAMES of the private rows,
 * never a value.
 * @throws when the person is not found
 */
export function auditText(s: AppState, who: CardWho, pick: CardPick, today: ISODate, how: CardHow): string {
  const person = cardDoc(s, who, pick, today).person;
  const names = privateNames(cardMenu(s, who, pick.range, today, pick.closed), pick.private);
  const extra = names.length ? ', μπήκαν και: ' + names.join(', ') : '';
  return 'Εξαγωγή ατομικής καρτέλας ' + person + ' (' + HOW[how] + ')' + extra;
}
