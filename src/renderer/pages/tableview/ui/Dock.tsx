// The bottom line: how many rows (or the ticked ones), and «Αποθήκευση σε Excel».
//
// Purpose: `Dock`.
// Does NOT: make the file (model/useExcel.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-screen.test.ts.
import { readyViews } from '../../../../core/tableview';
import { Button, useEscape } from '../../../shared/ui';
import { hideOff, hideRows, showAll } from '../model/edit';
import { countWords, gridOf, spanWords } from '../model/grid';
import { focusSoon } from '../model/tableFocus';
import type { RowPick } from '../model/useRowPick';
import { sheetOf } from '../model/sheet';
import { useExcel } from '../model/useExcel';
import type { Shown } from '../model/useTable';
import type { TableviewModel } from '../model/useTableview';
import { useColumns } from './Summary';

/** After the screen changes, the focus goes to the first row name. */
const toRows = () => focusSoon(() => document.querySelector<HTMLElement>('.tv__t [data-rowhead]'));

/** «3 διαλεγμένες» with «Κρύψε», «Μόνο αυτές», «Άκυρο», in place of the count. */
function Picking({ m, shown, pick }: { m: TableviewModel; shown: Shown; pick: RowPick }) {
  // the lines of the answer, without the group lines over soldiers
  const all = shown.answer.rows.filter((r) => r.kind === 'row').map((r) => r.key);
  const on = all.filter((k) => pick.ticked?.has(k));
  const rest = all.filter((k) => !pick.ticked?.has(k));
  const end = () => {
    pick.stop();
    toRows();
  };
  useEscape(end);
  const hide = (keys: string[]) => {
    m.setup.change((d) => hideRows(d, keys));
    end();
  };
  const offer = (label: string, keys: string[]) => {
    const off = on.length ? hideOff(m.def, keys.length) : 'Διάλεξε πρώτα γραμμές';
    return (
      <Button variant="outline" aria-disabled={off ? true : undefined} data-tip={off} onClick={() => off || hide(keys)}>
        {label}
      </Button>
    );
  };
  return (
    <span className="tv__picking">
      <span className="tv__dock-n" role="status">
        {on.length === 1 ? '1 διαλεγμένη' : on.length + ' διαλεγμένες'}
      </span>
      {offer('Κρύψε', on)}
      {offer('Μόνο αυτές', rest)}
      <Button variant="outline" onClick={end}>
        Άκυρο
      </Button>
    </span>
  );
}

/** The count of the rows, with the way back for the ones hidden by hand. */
function Count({ m, shown }: { m: TableviewModel; shown: Shown }) {
  const hidden = shown.answer.shown?.hidden;
  return (
    <span className="tv__dock-n">
      {countWords(shown.def, shown.answer)}
      {!!hidden && (
        <button
          type="button"
          className="tv__link tv__unhide"
          onClick={() => {
            m.setup.change(showAll);
            toRows();
          }}
        >
          {shown.def.row.by === 'person' ? 'Δείξε τους' : 'Δείξε τες'}
        </button>
      )}
    </span>
  );
}

/** Props of `Dock`. */
export interface DockProps {
  m: TableviewModel;
  shown: Shown | null;
  empty: boolean;
  pick: RowPick;
}

/** The dock. */
export function Dock({ m, shown, empty, pick }: DockProps) {
  const cols = useColumns(shown?.def.cols ?? [], shown?.def.row);
  const ready = shown && !empty ? shown : null;
  // why from the answer: while a new view is asked, the old table is still on the screen
  const name = readyViews(true).find((v) => ready?.key.startsWith(v.id + '|'))?.name ?? m.view.name;
  const save = useExcel(name);
  return (
    <div className="tv__dock">
      {!ready ? <span /> : pick.ticked ? <Picking m={m} shown={ready} pick={pick} /> : <Count m={m} shown={ready} />}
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
