// «Δείξε ως» and «Στη γραμμή «Σύνολο»» of the window «Δική μου στήλη».
//
// Purpose: `Look`.
// Does NOT: keep the choices (model/useOwnCol.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-own-screen.test.ts.
import type { OwnCol } from '../../../../../core/tableview';
import { Select } from '../../../../shared/ui';
import type { OwnColModel } from '../../model/useOwnCol';

const ENDS: { id: OwnCol['end']; label: string }[] = [
  { id: 'same', label: 'Ο ίδιος υπολογισμός πάνω στα σύνολα' },
  { id: 'sum', label: 'Άθροισμα των γραμμών' },
  { id: 'none', label: 'Κενό' },
];

/** The two fields; no «Σύνολο» for a table without that line. */
export function Look({ own }: { own: OwnColModel }) {
  const d = own.draft;
  return (
    <>
      <h3 className="tv__lbl">Δείξε ως</h3>
      <div className="tv__own-row">
        <Select
          aria-label="Δείξε ως"
          value={d.show}
          onChange={(e) => own.change({ show: e.target.value as OwnCol['show'], chosen: true })}
        >
          <option value="num">Αριθμός</option>
          <option value="pct">Ποσοστό %</option>
        </Select>
        <Select
          aria-label="Δεκαδικά"
          value={d.dec}
          onChange={(e) => own.change({ dec: Number(e.target.value) as OwnCol['dec'], chosen: true })}
        >
          <option value="0">0 δεκαδικά</option>
          <option value="1">1 δεκαδικό</option>
          <option value="2">2 δεκαδικά</option>
        </Select>
      </div>
      {own.hasTotal && (
        <fieldset className="tv__own-ends">
          <legend className="tv__lbl">Στη γραμμή «Σύνολο»</legend>
          {ENDS.map((e) => (
            <label key={e.id} className="tv__tick">
              <input
                type="radio"
                name="tv-own-end"
                checked={d.end === e.id}
                onChange={() => own.change({ end: e.id })}
              />
              {e.label}
            </label>
          ))}
        </fieldset>
      )}
    </>
  );
}
