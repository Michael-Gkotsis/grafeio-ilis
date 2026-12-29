// The cadre statuses of a status page that are in force today.
// Purpose: `CadreRows` draws one row for each (name with «στέλεχος» mark, kind, days, how long) and the one button
//   «Πρόγραμμα αδειών…»; in «Όλοι» it sits under a band «Στελέχη · N».
// Does NOT: edit anything: cadre statuses are written in Στελέχη › «Πρόγραμμα αδειών», so the only button goes there.
// Owner layer: renderer/pages/statuses. Why: @decision Michael 15/12 (PA.2, B1, B2, B5).
// Covering test: test/pa2-who-screen.test.ts.
import { OfficeTag } from '../../../entities/person';
import { Button } from '../../../shared/ui';
import { bandTitle, cadreEmpty, type CadreRow } from '../model/whoView';

/** Props of `CadreRows`. */
export interface CadreRowsProps {
  rows: CadreRow[];
  /** The kind that filters the list ('' = all), for the empty words. */
  kind: string;
  /** True in «Όλοι»: the rows come under a small band with their number. */
  band: boolean;
  /** False = no «στέλεχος» mark (only the cadre is open). */
  mark: boolean;
  /** Missing = «Πρόγραμμα αδειών» is closed: no button. */
  onPlan?: () => void;
}

/** The rows as a card, the same lines as the soldiers' list. */
export function CadreRows({ rows, kind, band, mark, onPlan }: CadreRowsProps) {
  // «Όλοι» with no member in this status: the band and one quiet line, no empty card under the soldiers' list
  if (band && !rows.length)
    return (
      <div className="stwho__cadre">
        <h3 className="stwho__band">{bandTitle(0)}</h3>
        <p className="note">{cadreEmpty(kind)}</p>
      </div>
    );
  return (
    <div className="stwho__cadre">
      {band && <h3 className="stwho__band">{bandTitle(rows.length)}</h3>}
      <div className="ui-card">
        {rows.length ? (
          <ul className="rec">
            {rows.map((r) => (
              <li key={r.key}>
                <div>
                  <b className="who">{r.name}</b>
                  <OfficeTag sub={r.sub} /> {mark && <span className="stwho__mark">στέλεχος</span>}
                  {mark && ' '}
                  <span className="stwho__kind">{r.pun ? r.kind + ' · ' + r.pun : r.kind}</span>
                  <small>
                    {r.range} · {r.left}
                  </small>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty">{cadreEmpty(kind)}</div>
        )}
      </div>
      {onPlan && (
        <p className="stwho__plan">
          <Button variant="outline" onClick={onPlan}>
            Πρόγραμμα αδειών…
          </Button>
        </p>
      )}
    </div>
  );
}
