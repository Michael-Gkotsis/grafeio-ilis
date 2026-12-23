// Έντυπα › form page, «Πού γράφει» of a form on a file of the user: «Στοιχεία σε κελιά έξω από τον πίνακα» (the
// header, the date, the signatures…): the tags the file has, the cells the user picked, the tags of rows of a table
// with numbers found in the file, and the list that adds one.
// Purpose: `MapCells`.
// Does NOT: read the file (main: IPC `repInspect`) or wait for the click on a cell (the page does, `picking`).
// Owner layer: renderer/pages/reports. Why: cut from ui/map/Mapping.tsx in the Έντυπα redesign step G (plan section
//   4.8): the box is closed until the user wants it, and its closed line says what it holds.
// Covering test: test/reports-map-step.test.ts.
import type { TplInspect } from '../../../../../shared/api';
import { CELLS, cellOf, type Report } from '../../../../../shared/reports';
import { tagId, type tagsOf, type ValueTable } from '../../../../../shared/values';
import { cx } from '../../../../shared/lib/cx';
import { useStore } from '../../../../shared/model';
import { Icon, Select } from '../../../../shared/ui';
import { cellsSay } from '../../model/mapRows';
import { cellShown } from '../../model/repShown';

/** Props of `MapCells`. */
export interface MapCellsProps {
  insp: TplInspect;
  r: Report;
  upd: (x: Partial<Report>) => void;
  /** Starts the wait for a click on a cell for the item with this key. */
  setPicking: (k: string | null) => void;
  vals?: ValueTable[];
  /** The tags of the rows of the tables with numbers. */
  vtags: ReturnType<typeof tagsOf>['map'];
}

// the tags of value-table rows found in the file: each one matches a row or not
function valCells({ insp, vals, vtags }: MapCellsProps): { ref: string; tag: string; row?: string }[] {
  if (!(vals || []).length) return [];
  return (insp.unknown || []).map((u) => {
    const e = vtags.get(tagId(u.tag));
    return { ...u, row: e?.t.rows[e.i].label };
  });
}

function cellList(p: MapCellsProps, found: ReturnType<typeof valCells>) {
  const { insp, r, upd } = p;
  return (
    <ul className="rep-cells">
      {insp.tags.map((t) => (
        <li key={'t' + t.ref}>
          <b>{t.ref}</b> {cellOf(t.k)?.label}
          <small className="muted">
            {' · από {'}
            {cellOf(t.k)?.tag}
            {'} στο Excel'}
          </small>
        </li>
      ))}
      {r.cells
        .filter((c) => cellOf(c.k))
        .map((c) => (
          <li key={c.ref}>
            <b>{c.ref}</b> {cellOf(c.k)?.label}
            <button
              type="button"
              className="rep-picks__x"
              aria-label={'Βγάλε: ' + cellOf(c.k)?.label}
              onClick={() => upd({ cells: r.cells.filter((x) => x !== c) })}
            >
              {Icon.x}
            </button>
          </li>
        ))}
      {!insp.tags.length && !r.cells.some((c) => cellOf(c.k)) && !found.length && (
        <li className="muted">Κανένα ακόμα.</li>
      )}
      {found.map((t) => (
        <li key={'v' + t.ref} className={cx(!t.row && 'is-bad')}>
          <b>{t.ref}</b>
          {' {'}
          {t.tag}
          {'}'}
          <small className="muted">
            {' · '}
            {t.row
              ? 'παίρνει την τιμή «' + t.row + '» (πίνακας με αριθμούς)'
              : 'δεν ταιριάζει με καμία γραμμή πίνακα με αριθμούς: μένει κενό'}
          </small>
        </li>
      ))}
    </ul>
  );
}

/** «Στοιχεία σε κελιά έξω από τον πίνακα»: closed until the user opens it; the closed line says what it holds. */
export function MapCells(p: MapCellsProps) {
  const { insp, r, setPicking } = p;
  const found = valCells(p);
  const mine = r.cells.filter((c) => cellOf(c.k));
  const keys = [...insp.tags.map((t) => t.k), ...mine.map((c) => c.k)];
  const { state } = useStore();
  const free = CELLS.filter((c) => cellShown(state.settings, c.k) && !r.cells.some((x) => x.k === c.k));
  return (
    <details className="repick__more">
      <summary>
        <b>Στοιχεία σε κελιά έξω από τον πίνακα</b>
        <span className="muted">{cellsSay(keys)}</span>
      </summary>
      <div className="stack">
        <p className="note">
          Η κεφαλίδα, η ημερομηνία, ο τίτλος, οι υπογραφές: κάθε ένα γράφεται σε ένα κελί του αρχείου.
        </p>
        {cellList(p, found)}
        <Select
          className="ui-select"
          aria-label="Πρόσθεσε στοιχείο σε κελί"
          value=""
          onChange={(e) => e.target.value && setPicking(e.target.value)}
        >
          <option value="">+ Στοιχείο σε κελί (μετά κλικ στο κελί)…</option>
          {free.map((c) => (
            <option key={c.k} value={c.k}>
              {c.label}
            </option>
          ))}
        </Select>
        <p className="note">
          {
            'Μπορείς και να γράψεις μέσα στο Excel ετικέτες σε αγκύλες, π.χ. {ΚΕΦΑΛΙΔΑ}, {ΗΜΕΡΟΜΗΝΙΑ}, {ΤΟΠΟΣ ΗΜΕΡΟΜΗΝΙΑ}, {ΣΥΝΟΛΟ}, {ΛΟΧΙΑΣ}, {ΔΙΟΙΚΗΤΗΣ}: γεμίζουν μόνες τους.'
          }
        </p>
      </div>
    </details>
  );
}
