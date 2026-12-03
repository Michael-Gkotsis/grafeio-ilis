// The writes of the cadre sheet.
// Purpose: `deleteAbs` removes one status of the member, `deleteNoDuty` one «Δεν θέλει υπηρεσία» range, `memberDeleted` closes
//   the sheet after the member was deleted; all toast with an undo.
// Does NOT: ask for confirmation or delete the member (features/person-delete does).
// Owner layer: renderer/widgets/cadre-sheet. Why: moved verbatim from screens/cadre.ts (Phase 5.3c).
// Covering test: test/cadre.test.ts.
import { rankTxt } from '../../../../shared/ranks';
import type { Cadre, CadreAbs } from '../../../../shared/domain';
import type { CadreSheetModel } from './useCadreSheet';

/** Delete one status of the member; the toast offers undo. */
export async function deleteAbs({ run, toast, undoMark }: CadreSheetModel, a: CadreAbs) {
  if (await run({ t: 'deleteCadreAbs', id: a.id }, false))
    toast({ text: 'Διαγράφηκε η κατάσταση', actions: [undoMark()] });
}

/** After «Διαγραφή…» (features/person-delete): close the sheet; the toast offers undo. */
export function memberDeleted({ toast, undoMark }: CadreSheetModel, c: Cadre, onClose: () => void) {
  onClose();
  toast({ text: 'Διαγράφηκε: ' + rankTxt(c) + ' ' + c.last, actions: [undoMark()] });
}

/** Delete one «Δεν θέλει υπηρεσία» range of the member; the toast offers undo. */
export async function deleteNoDuty({ run, toast, undoMark }: CadreSheetModel, id: string) {
  if (await run({ t: 'deleteCadreNoDuty', id }, false))
    toast({ text: 'Διαγράφηκε «δεν θέλει υπηρεσία»', actions: [undoMark()] });
}
