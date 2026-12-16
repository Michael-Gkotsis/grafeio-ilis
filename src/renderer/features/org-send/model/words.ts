// The names of the office levels in sentences about the office above.
//
// Purpose: `levelNoun`, `toParentTitle`, `sendButton`, `exchangeReadOnly`.
// Does NOT: send anything (useSendPack.ts) or read the org file.
// Owner layer: renderer/features/org-send. Why: «Ανταλλαγή» and «Σήμερα» use the same words and may not import each other.
// Covering test: test/levels-screens.test.ts.
import { desksOf, type OrgFile, type OrgLevel } from '../../../../core/org';

const NOUN: Record<OrgLevel, string> = { company: 'Λόχος', unit: 'Μονάδα', brigade: 'Ταξιαρχία' };

/** «Λόχος», «Μονάδα» or «Ταξιαρχία». */
export const levelNoun = (level: OrgLevel): string => NOUN[level];

/** «Προς τη Μονάδα» or «Προς την Ταξιαρχία» (the card of «Σήμερα»); the level is the one of the office above. */
export const toParentTitle = (level: OrgLevel): string =>
  level === 'brigade' ? 'Προς την Ταξιαρχία' : 'Προς τη Μονάδα';

/** «Στείλε στη Μονάδα…» or «Στείλε στην Ταξιαρχία…». */
export const sendButton = (level: OrgLevel): string =>
  level === 'brigade' ? 'Στείλε στην Ταξιαρχία…' : 'Στείλε στη Μονάδα…';

/** «Όλη η Μονάδα» or «Όλη η Ταξιαρχία»: the name of the scope that joins the offices below (`level` = the own office). */
export const allName = (level: OrgLevel): string => (level === 'brigade' ? 'Όλη η Ταξιαρχία' : 'Όλη η Μονάδα');

/** The line of «Ανταλλαγή» on a PC that is not the main desk: only the main desk sends up and takes from below. */
export const exchangeReadOnly = (org: OrgFile): string =>
  `Τα πακέτα προς τη Μονάδα και από τα γραφεία από κάτω τα στέλνει και τα παίρνει το ${desksOf(org)[0].name}.`;
