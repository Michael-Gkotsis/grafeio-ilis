// The right column of «Στελέχη»: why the cadre are absent or prevented, and who is on duty today.
// Purpose: `CadreSide`: «Απόντες ανά λόγο», «Κωλυόμενοι ανά λόγο» (a line and a small bar for each reason) and «Σε
//   υπηρεσία σήμερα» (a chip «ΑΥ: ΛΓΟΣ ΑΛΦΑ Α.» for each duty of the cadre schedule of the day).
// Does NOT: count (model/cadreStrength.ts `reasonsOf`, `dutyChips`).
// Owner layer: renderer/pages/strength. Why: @decision Michael 15/12 (PA.3, B10). It goes under the table when the window
//   is narrow (strengthCadre.css).
// Covering test: test/screens-strength-who.test.ts.
import type { CSSProperties } from 'react';
import { Card } from '../../../shared/ui';
import { useStore } from '../../../shared/model';
import { strengthShows } from '../model/plain';
import { barWidth } from '../model/allView';
import type { Reason } from '../model/cadreStrength';

/** Props of `CadreSide`. */
export interface CadreSideProps {
  away: Reason[];
  kol: Reason[];
  duty: string[];
}

function ReasonList({ title, rows, tone }: { title: string; rows: Reason[]; tone: 'bad' | 'warn' }) {
  const n = rows.reduce((a, r) => a + r.n, 0);
  return (
    <section className="strength__reasons">
      <h3>
        {title} · {n}
      </h3>
      {rows.length ? (
        <ul>
          {rows.map((r) => (
            <li key={r.label} style={{ '--w': barWidth(r, rows) + '%' } as CSSProperties}>
              <span>{r.label}</span>
              <i className={'strength__hb strength__hb--' + tone} />
              <b className="num">{r.n}</b>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">Κανείς.</p>
      )}
    </section>
  );
}

/** The card with the two reason lists and the duties of today. */
export function CadreSide({ away, kol, duty }: CadreSideProps) {
  const shows = strengthShows(useStore().state.settings);
  return (
    <Card>
      <ReasonList title="Απόντες ανά λόγο" rows={away} tone="bad" />
      <ReasonList title="Κωλυόμενοι ανά λόγο" rows={kol} tone="warn" />
      {shows.duty && (
        <section className="strength__reasons">
          <h3>Σε υπηρεσία σήμερα · {duty.length}</h3>
          {duty.length ? (
            <p className="strength__chips">
              {duty.map((d) => (
                <span key={d} className="strength__chip">
                  {d}
                </span>
              ))}
            </p>
          ) : (
            <p className="empty">Κανένα στέλεχος στο πρόγραμμα υπηρεσιών στελεχών σήμερα.</p>
          )}
        </section>
      )}
    </Card>
  );
}
