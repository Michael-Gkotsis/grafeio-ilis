// The bottom line: how many rows, and «Αποθήκευση σε Excel».
//
// Purpose: `Dock`.
// Does NOT: make the file (model/useExcel.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-screen.test.ts.
import { readyViews } from '../../../../core/tableview';
import { Button } from '../../../shared/ui';
import { countWords, gridOf, spanWords } from '../model/grid';
import { sheetOf } from '../model/sheet';
import { useExcel } from '../model/useExcel';
import type { Shown } from '../model/useTable';
import type { TableviewModel } from '../model/useTableview';
import { useColumns } from './Summary';

/** The dock. */
export function Dock({ m, shown, empty }: { m: TableviewModel; shown: Shown | null; empty: boolean }) {
  const cols = useColumns(shown?.def.cols ?? []);
  const ready = shown && !empty ? shown : null;
  // why from the answer: while a new view is asked, the old table is still on the screen
  const name = readyViews(true).find((v) => ready?.key.startsWith(v.id + '|'))?.name ?? m.view.name;
  const save = useExcel(name);
  return (
    <div className="tv__dock">
      <span className="tv__dock-n">{ready && countWords(ready.def, ready.answer)}</span>
      <Button
        variant="outline"
        disabled={!ready}
        data-tip={ready ? undefined : 'Δεν υπάρχει ακόμα πίνακας'}
        onClick={() =>
          ready &&
          save(sheetOf(name, gridOf(ready.def, ready.answer, cols), !!ready.def.turned, spanWords(ready.answer)))
        }
      >
        Αποθήκευση σε Excel
      </Button>
    </div>
  );
}
