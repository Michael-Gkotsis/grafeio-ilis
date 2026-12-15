// «Αποθήκευση αντιγράφου ως…» in a dialog «Χάρτης…»: the unit's form with the changes of the draft, in a new file.
//
// Purpose: `useCopyOut` gives the action of the button: main asks the user for the new file and writes it; the screen
//   says where the copy is, or why it was not written.
// Does NOT: write a file (main does, `mapCopy`) or change the draft. The unit's own file is refused by main.
// Owner layer: renderer/features/cell-map. Imports shared/ and core only.
// Why: ported from main (step 4b). The two dialogs (services, ΗΚΑΙ) share it. A unit that keeps this copy as its own
//   file gets its map applied with no changes and no warning.
// Covering test: test/cell-map-grow-screen.test.ts (the dialog flow in jsdom).
import type { RowOp } from '../../../../core/excel-in/cellMap';
import type { FormKind } from '../../../../shared/sources';
import { fileWhere } from '../../../shared/lib/folderTail';
import { useToast } from '../../../shared/ui';

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The action: `sheet` = the sheet of the map, `ops` = the changes of the draft. Nothing is said when the user cancels. */
export function useCopyOut(form: FormKind, file: string | undefined) {
  const toast = useToast();
  return async (sheet: string, ops: RowOp[]) => {
    try {
      const r = await window.api.mapCopy(form, { ...(file ? { file } : {}), sheet, ops });
      if (!r) return;
      if (!r.ok) return toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
      toast({ text: 'Αποθηκεύτηκε αντίγραφο με τις αλλαγές: ' + fileWhere(r.file) });
    } catch (e) {
      toast({ tone: 'bad', title: 'Δεν έγινε.', text: errorText(e) });
    }
  };
}
