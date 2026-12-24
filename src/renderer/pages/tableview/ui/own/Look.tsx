// «Δείξε το ως», and folded the decimals and «Στη γραμμή «Σύνολο»» of the panel «Δικός μου υπολογισμός».
//
// Purpose: `Look`.
// Does NOT: keep the choices (model/useOwnCol.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-own-screen.test.ts.
import type { ReactNode } from 'react';
import type { OwnCol } from '../../../../../core/tableview';
import { Segmented, Select } from '../../../../shared/ui';
import type { OwnColModel } from '../../model/useOwnCol';

const ENDS: { id: OwnCol['end']; label: string }[] = [
  { id: 'same', label: 'Ο ίδιος υπολογισμός πάνω στα σύνολα' },
  { id: 'sum', label: 'Άθροισμα των γραμμών' },
  { id: 'none', label: 'Κενό' },
];

/** «Δείξε το ως»; the decimals, the «Σύνολο» line and the sentence are folded. */
export function Look({ own, children }: { own: OwnColModel; children?: ReactNode }) {
  const d = own.draft;
  return (
    <>
      <div className="tv__own-as">
        <span>Δείξε το ως</span>
        <Segmented<OwnCol['show']>
          label="Δείξε το ως"
          value={d.show}
          onChange={(show) => own.change({ show, chosen: true, dec: show === 'pct' ? 1 : d.dec })}
          items={[
            { value: 'num', label: 'Αριθμό' },
            { value: 'pct', label: 'Ποσοστό' },
          ]}
        />
      </div>
      <details className="tv__more">
        <summary>Περισσότερα</summary>
        <h3 className="tv__lbl">Δεκαδικά</h3>
        <Select
          aria-label="Δεκαδικά"
          value={d.dec}
          onChange={(e) => own.change({ dec: Number(e.target.value) as OwnCol['dec'] })}
        >
          <option value="0">0 δεκαδικά</option>
          <option value="1">1 δεκαδικό</option>
          <option value="2">2 δεκαδικά</option>
        </Select>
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
        {children}
      </details>
    </>
  );
}
