// The card «Ποιοι είναι (n)» of the page of a measure: rank, name, the reason and the number of each person.
//
// Purpose: `MeasureWho` draws the people behind the number as a table (first `WHO_FIRST`, then «Δείξε όλους (n)»); a soldier is
//   a button that opens his card, in the own office only. With no people it says so, but only when the facts are ready.
// Does NOT: ask anything or make the lines (model/measureWho.ts).
// Owner layer: renderer/pages/analyses. Why: the people show on every page that has people, not only inside «Γιατί άλλαξε».
// Covering test: test/analyses-home-screen.test.ts.
import { useState } from 'react';
import { useNav, useReadOnly } from '../../../shared/model';
import { Card } from '../../../shared/ui';
import { WHO_FIRST, type WhoData } from '../model/measureWho';

/** The card; `data` = null means no person stands behind the number (`ready` tells if the answers are all here). */
export function MeasureWho({ data, ready }: { data: WhoData | null; ready: boolean }) {
  const [all, setAll] = useState(false);
  const nav = useNav();
  const readOnly = useReadOnly();
  if (!data) {
    return ready ? <p className="an__note">Αυτός ο δείκτης δεν έχει άτομα.</p> : null;
  }
  const shown = all ? data.lines : data.lines.slice(0, WHO_FIRST);
  return (
    <Card title={'Ποιοι είναι (' + data.lines.length + ')'}>
      <div className="an__wtable-scroll">
        <table className="an__wtable" aria-label="Ποιοι είναι">
          <thead>
            <tr>
              <th className="an__wcell an__wcell--head">Βαθμός</th>
              <th className="an__wcell an__wcell--head">Όνομα</th>
              {data.reasonHead && <th className="an__wcell an__wcell--head">{data.reasonHead}</th>}
              {data.valueHead && <th className="an__wcell an__wcell--head an__wcell--num">{data.valueHead}</th>}
            </tr>
          </thead>
          <tbody>
            {shown.map((l) => (
              <tr key={l.key}>
                <td className="an__wcell an__wcell--rank">{l.rank}</td>
                <td className="an__wcell">
                  {!readOnly && l.key.startsWith('p:') ? (
                    <button
                      type="button"
                      className="an__link an__pname"
                      onClick={() => nav.openPerson(+l.key.slice(2))}
                    >
                      {l.name}
                    </button>
                  ) : (
                    l.name
                  )}
                </td>
                {data.reasonHead && <td className="an__wcell">{l.reason}</td>}
                {data.valueHead && <td className="an__wcell an__wcell--num">{l.valueText}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.notes?.map((n) => (
        <p key={n} className="an__note">
          {n}
        </p>
      ))}
      {!all && data.lines.length > WHO_FIRST && (
        <button type="button" className="an__link" onClick={() => setAll(true)}>
          Δείξε όλους ({data.lines.length})
        </button>
      )}
    </Card>
  );
}
