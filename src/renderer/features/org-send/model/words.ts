// The names of the office levels in sentences about the office above.
//
// Purpose: `levelNoun`, `toParentTitle`, `sendButton`, `exchangeReadOnly`.
// Does NOT: send anything (useSendPack.ts) or read the org file.
// Owner layer: renderer/features/org-send. Why: «Ανταλλαγή» and «Σήμερα» use the same words and may not import each other.
// Covering test: test/levels-screens.test.ts.
import { desksOf, parentAcc, tierRow, type OrgFile, type TierIn } from '../../../../core/org';

/** «Λόχος», «Μονάδα», «Ταξιαρχία»…: the noun of an office, of its tier or of an old level. */
export const levelNoun = (o: TierIn): string => tierRow(o).noun;

/** «Προς τη Μονάδα» or «Προς την Ταξιαρχία» (the card of «Σήμερα»); `parent` = the office above. */
export const toParentTitle = (parent: TierIn): string => 'Προς ' + tierRow(parent).acc;

/** «Στείλε στη Μονάδα…» or «Στείλε στην Ταξιαρχία…». */
export const sendButton = (parent: TierIn): string => 'Στείλε ' + tierRow(parent).at + '…';

/** «Όλη η Μονάδα» or «Όλη η Ταξιαρχία»: the name of the scope that joins the offices below (`self` = the own office). */
export const allName = (self: TierIn): string => tierRow(self).all;

/** The line of «Ανταλλαγή» on a PC that is not the main desk: only the main desk sends up and takes from below. */
export const exchangeReadOnly = (org: OrgFile): string =>
  `Τα πακέτα προς ${parentAcc(org.parent)} και από τα γραφεία από κάτω τα στέλνει και τα παίρνει το ${desksOf(org)[0].name}.`;
