// The two analysis cards of the page of a measure: «Γιατί άλλαξε» (or «Πού άλλαξε») and the bars «Ανά …».
//
// Purpose: `MeasureSide` draws the change of each group between the first and the last day (rows «+5» and the total line
//   of the change) and the bars by the split, on the scale 0–100 for a share, from 0 otherwise; a bar on the wrong side of the
//   limit is orange. A card that has no data is not drawn; the cards are items of the grid row of the page (a fragment).
// Does NOT: ask the worker or choose the split (model/measurePage.ts, measureAsk.ts); the people are ui/MeasureWho.tsx.
// Owner layer: renderer/pages/analyses. Why: the people list is no longer inside the «Γιατί» card (Michael 17/12).
// Covering test: test/analyses-home-screen.test.ts.
import type { CSSProperties } from 'react';
import { cx } from '../../../shared/lib/cx';
import { Card } from '../../../shared/ui';
import type { PageData } from '../model/measurePage';
import { signed } from '../model/measureView';

/** The two cards. */
export function MeasureSide({ d }: { d: PageData }) {
  return (
    <>
      {d.why && (
        <Card title={d.why.title}>
          <p className="an__note">{d.why.sub}</p>
          {d.why.rows.length === 0 ? (
            <p className="an__note">Δεν άλλαξε τίποτα.</p>
          ) : (
            <ul className="an__why">
              {d.why.rows.map((r) => (
                <li key={r.key}>
                  <span>{r.label}</span>
                  <b>{signed(r.d)}</b>
                </li>
              ))}
              <li className="an__why-total">
                <span>Σύνολο αλλαγής</span>
                <b>{signed(d.why.total)}</b>
              </li>
            </ul>
          )}
        </Card>
      )}
      {d.split && (
        <Card title={d.split.title}>
          <p className="an__note">{d.split.sub}</p>
          <ul className="an__sbars an__sbars--big">
            {d.split.bars.map((b) => (
              <li key={b.key} className="an__sbar">
                <span className="an__sbar-lab">{b.label}</span>
                <b className={cx('an__sbar-fill', b.low && 'is-low')} style={{ '--s': b.pct / 100 } as CSSProperties} />
                <span className="an__sbar-val">{b.value}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {!d.why && !d.split && (
        <p className="an__note an__mpcards-note">Για αυτόν τον δείκτη δεν υπάρχει ανάλυση ανά ομάδα.</p>
      )}
    </>
  );
}
