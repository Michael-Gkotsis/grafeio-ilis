// «Πρόσθεσε στο έντυπο» of the ΗΚΑΙ screen «Χάρτης…» (template map, step 4b), and «Αποθήκευση αντιγράφου ως…».
//
// Purpose: `GrowBox` (under the panel of a label) asks for the title of a new row or column and offers «Νέα γραμμή κάτω
//   από…» and «Νέα στήλη δεξιά από…»; `GrowNote` (the summary) says what entered so far, lists the formulas the user
//   must check, and has «Αναίρεση τελευταίας αλλαγής» and the copy; `CopyBtn` is the button «Αποθήκευση αντιγράφου ως…»
//   (also in «Γραμμές του εντύπου» of the services screen, RowsBox.tsx).
// Does NOT: change the form or the draft: it calls the actions it gets (model/useGrow.ts asks main for the new picture).
// Owner layer: renderer/features/cell-map.
// Why: ported from main (step 4b, src/renderer/screens/cellMapGrow.ts). A rank or a state the unit's form does not have
//   goes in next to a label that looks like it, with the same look and formulas; the totals of the form count it. Only
//   the file the app writes changes, never the unit's file, and the texts say so.
// Covering test: test/cell-map-grow-screen.test.ts (render and the dialog flow in jsdom).
import { MAX_PUT_TEXT } from '../../../../core/excel-in/cellMap';
import { refRC } from '../../../../core/excel-in/cellMapEdit';
import { Alert, Button } from '../../../shared/ui';
import { GROW_BUSY, growText, notesText, rightOfCols, underRows, type GrowProps } from '../model/grow';
import { useGrowBox } from '../model/useGrow';

const HELP =
  'Βαθμός ή κατάσταση που το έντυπο δεν έχει: η εφαρμογή βάζει μια νέα γραμμή ή στήλη δίπλα σε αυτή την ετικέτα, με' +
  ' την ίδια μορφή. Τα σύνολα του εντύπου τη μετρούν. Αλλάζει μόνο το αρχείο που βγάζει η εφαρμογή, όχι το δικό σου.';
const COPY_TIP = 'Το έντυπό σου με τις αλλαγές αυτές σε νέο αρχείο Excel. Το δικό σου αρχείο δεν αλλάζει.';

const Busy = ({ on }: { on: boolean }) =>
  on ? (
    <span className="realpv__busy" role="status">
      {GROW_BUSY}
    </span>
  ) : null;

/** «Αποθήκευση αντιγράφου ως…»: closed while main makes the new picture. */
export function CopyBtn({ busy, onCopy }: { busy: boolean; onCopy: () => void }) {
  return (
    <Button size="sm" variant="outline" disabled={busy} why={GROW_BUSY} data-tip={COPY_TIP} onClick={onCopy}>
      Αποθήκευση αντιγράφου ως…
    </Button>
  );
}

/** Props of `GrowBox`. */
export interface GrowBoxProps {
  /** The label the new row or column goes next to. */
  refCell: string;
  /** The rows and columns the label takes when it is a merged cell. */
  span?: [number, number];
  grow: GrowProps;
}

/** The box under the panel of a label. */
export function GrowBox({ refCell, span, grow }: GrowBoxProps) {
  const box = useGrowBox(refCell, span, grow);
  const at = refRC(refCell);
  return (
    <div className="cmap__rows">
      <h3 className="cmap__h">Πρόσθεσε στο έντυπο</h3>
      <p className="tm__help">{HELP}</p>
      <div className="field">
        <label className="field__label" htmlFor="hm-grow">
          Τίτλος της νέας γραμμής ή στήλης
        </label>
        <input
          id="hm-grow"
          className="ui-input"
          maxLength={MAX_PUT_TEXT}
          value={box.title}
          onChange={(e) => box.setTitle(e.target.value)}
        />
      </div>
      <div className="cmap__acts">
        <Button
          size="sm"
          variant="outline"
          disabled={!!box.rowWhy}
          why={box.rowWhy || undefined}
          onClick={() => grow.onGrow(box.pair.row, box.pair.rowPick)}
        >
          Νέα γραμμή κάτω από {underRows(at.r, box.rows)}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!!box.colWhy}
          why={box.colWhy || undefined}
          onClick={() => grow.onGrow(box.pair.col, box.pair.colPick)}
        >
          Νέα στήλη δεξιά από {rightOfCols(at.c, box.cols)}
        </Button>
      </div>
      <Busy on={grow.busy} />
    </div>
  );
}

/** The formulas the user must check, with «Δείξε το» / «Δείξε τα». Nothing when there is none. */
function NotesAlert({ grow }: { grow: GrowProps }) {
  const { notes } = grow;
  if (!notes.length) return null;
  return (
    <Alert tone="warn">
      <span>{notesText(notes)}</span>
      <Button size="sm" variant="outline" onClick={() => grow.onShow(notes)}>
        Δείξε {notes.length === 1 ? 'το' : 'τα'}
      </Button>
    </Alert>
  );
}

/** What entered so far, with the undo of the last change and the copy. Nothing when the form is as in the file. */
export function GrowNote({ grow }: { grow: GrowProps }) {
  if (!grow.ops.length) return null;
  return (
    <div className="cmap__rows">
      <h3 className="cmap__h">Αλλαγές στο έντυπο</h3>
      <p className="cmap__rowsum">
        Στο αρχείο που βγάζει η εφαρμογή {growText(grow.ops)}. Το δικό σου αρχείο δεν αλλάζει.
      </p>
      <NotesAlert grow={grow} />
      <div className="cmap__acts">
        <Button
          size="sm"
          variant="outline"
          disabled={grow.busy}
          why={GROW_BUSY}
          data-tip="Το έντυπο γυρίζει όπως ήταν πριν από την τελευταία αλλαγή"
          onClick={grow.onUndo}
        >
          Αναίρεση τελευταίας αλλαγής
        </Button>
        <CopyBtn busy={grow.busy} onCopy={grow.onCopy} />
        <Busy on={grow.busy} />
      </div>
    </div>
  );
}
