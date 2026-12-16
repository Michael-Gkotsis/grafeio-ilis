// The right column of the page of a measure: «Γιατί άλλαξε» (or «Πού άλλαξε») and the bars «Ανά …».
//
// Purpose: `MeasureSide` draws the change of each group between the first and the last day (rows «+5», the total line of
//   the change and «Ποιοι είναι (n) ›» = the people of the last day) and the bars by the split, on the scale 0–100 for a
//   share, from 0 otherwise; a bar on the wrong side of the limit is orange.
// Does NOT: ask the worker or choose the split (model/measurePage.ts, measureAsk.ts).
// Owner layer: renderer/pages/analyses. Why: the people list is the existing `WhoList`; a source with no people (the ΗΚΑΙ
//   days) says so in words.
// Covering test: test/analyses-home-screen.test.ts.
import type { CSSProperties } from 'react';
import { useState } from 'react';
import type { Query, Table } from '../../../../core/analytics/types';
import { cx } from '../../../shared/lib/cx';
import { Card } from '../../../shared/ui';
import type { PageData } from '../model/measurePage';
import { signed } from '../model/measureView';
import { whoKeysOf } from '../model/view';
import { WhoList } from './WhoList';

interface Who {
  q: Query;
  t: Table;
  /** The row of the last day (per 'day') or 0. */
  at: number;
}

/** The two cards. `who` = the main question with its table, for «Ποιοι είναι». */
export function MeasureSide({ d, who }: { d: PageData; who: Who | null }) {
  const [open, setOpen] = useState(false);
  const keys = who ? whoKeysOf(who.t, { i: who.at, j: 0 }) : [];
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
          {who && keys.length > 0 && (
            <button type="button" className="an__link" onClick={() => setOpen(!open)} aria-expanded={open}>
              Ποιοι είναι ({keys.length}) ›
            </button>
          )}
          {who && keys.length === 0 && d.facts.ready && (
            <p className="an__note">Για αυτόν τον δείκτη δεν υπάρχουν άτομα πίσω από τον δείκτη.</p>
          )}
          {open && who && <WhoList q={who.q} t={who.t} cell={{ i: who.at, j: 0 }} onClose={() => setOpen(false)} />}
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
      {!d.why && !d.split && <p className="an__note">Για αυτόν τον δείκτη δεν υπάρχει ανάλυση ανά ομάδα.</p>}
    </>
  );
}
