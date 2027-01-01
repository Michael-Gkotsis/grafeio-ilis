// The fixed words of the papers of the θάλαμοι in main: the key of their print settings and the history line.
//
// Purpose: `ROOMS_PRINT`, `auditText` and `officeFileName`.
// Does NOT: import Electron or write anything.
// Owner layer: main (architecture), `features/roomPrint`. Why: pure, so a test reads it without Electron.
// Covering test: test/room-print-ipc.test.ts.
import type { CardHow } from '../../../core/card';
import { safeName } from '../../../core/forms/fileNames';
import { upper } from '../../../core/lib/text';
import type { RoomPaper, RoomWhat } from '../../../core/rooms/paper';

/** The key of the saved print settings (`meta.json` printPrefs). */
export const ROOMS_PRINT = 'ΚΑΤΟΨΗ ΘΑΛΑΜΩΝ';

const HOW: Record<CardHow, string> = { xlsx: 'Excel', pdf: 'PDF', print: 'εκτύπωση' };
const WHAT: Record<RoomWhat, string> = { plan: 'κάτοψη', cover: 'κάλυψη', labels: 'καρτελάκια' };

/** The file name of a paper of another office: the name as it is, then the office in capitals. */
export const officeFileName = (name: string, office: string): string =>
  name.replace(/\.xlsx$/, ` ${upper(safeName(office))}.xlsx`);

/** «Θάλαμοι: κάτοψη (PDF)». */
export const auditText = (paper: RoomPaper, how: CardHow): string => `Θάλαμοι: ${WHAT[paper.what]} (${HOW[how]})`;
