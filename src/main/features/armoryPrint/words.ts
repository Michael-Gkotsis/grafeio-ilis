// The fixed words of the papers of the weapons room in main: the keys of their print settings and the history line.
//
// Purpose: `ARMORY_PRINT` and `auditText`.
// Does NOT: import Electron or write anything.
// Owner layer: main (architecture), `features/armoryPrint`. Why: pure, so a test reads it without Electron.
// Covering test: test/armory-print-ipc.test.ts.
import type { CardHow } from '../../../core/card';
import type { WeaponPaper, WeaponWhat } from '../../../core/armory/paper';

/** The keys of the saved print settings (`meta.json` printPrefs): the drawing is landscape, a list is portrait. */
export const ARMORY_PRINT: Record<WeaponWhat, string> = {
  room: 'ΣΧΕΔΙΟ ΟΠΛΑΠΟΘΗΚΗΣ',
  rack: 'ΟΠΛΟΒΑΣΤΟΙ',
};

const HOW: Record<CardHow, string> = { xlsx: 'Excel', pdf: 'PDF', print: 'εκτύπωση' };
const WHAT: Record<WeaponWhat, string> = { room: 'σχέδιο', rack: 'οπλοβαστός' };

/** «Οπλαποθήκη: σχέδιο (PDF)». */
export const auditText = (paper: WeaponPaper, how: CardHow): string => `Οπλαποθήκη: ${WHAT[paper.what]} (${HOW[how]})`;
