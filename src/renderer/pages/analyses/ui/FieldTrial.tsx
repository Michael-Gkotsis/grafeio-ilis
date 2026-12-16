// «Δοκιμή»: the first rows of the formula on the real data, and the «Όλοι» row made from the totals.
//
// Purpose: `FieldTrial` shows the small table of `TrialView`, or the sentence of the engine when the formula cannot run, or
//   a waiting line. A value that has no number (a division by 0) is «—».
// Does NOT: run the formula (model/useFieldTrial.ts) or judge it (FieldChecks.tsx).
// Owner layer: renderer/pages/analyses. Why: mockup s4; the user sees what the formula gives before saving it.
// Covering test: test/analyses-own-field-screen.test.ts.
import { dmy } from '../../../../core/lib/dates';
import { cx } from '../../../shared/lib/cx';
import { Card } from '../../../shared/ui';
import type { FieldPage } from '../model/useFieldPage';

/** The card. */
export function FieldTrial({ f }: { f: FieldPage }) {
  const { view, trial } = f;
  const range = trial.data?.range;
  return (
    <Card title={'Δοκιμή' + (range ? ': ' + dmy(range.from).slice(0, 5) + ' ως ' + dmy(range.to).slice(0, 5) : '')}>
      {trial.error && (
        <p className="an__error" role="alert">
          {trial.error}
        </p>
      )}
      {!f.parsed.ok && <p className="an__note">Η δοκιμή αρχίζει όταν ο τύπος είναι ολόκληρος.</p>}
      {f.parsed.ok && !view && !trial.error && (
        <p className="an__busy" role="status">
          Υπολογισμός…
        </p>
      )}
      {view && (
        <table className="an__trial">
          <thead>
            <tr>
              {view.heads.map((h, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed columns; two sources may share a name
                <th key={h + i} scope="col" className={cx('an__tc an__tc--head', i === 0 && 'an__tc--name')}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.rows.map((r) => (
              <tr key={r.key}>
                <td className="an__tc an__tc--name">{r.label}</td>
                {r.cells.map((c, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: fixed columns; two sources may share a name
                  <td key={i} className={cx('an__tc', i === r.cells.length - 1 && 'an__trial-res')}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="an__trial-sum">
              <td className="an__tc an__tc--name an__tc--sum">{view.total.label}</td>
              {view.total.cells.map((c, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed columns; two sources may share a name
                <td key={i} className="an__tc an__tc--sum">
                  {c}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      )}
      {view && f.draft.per === 'person' && <p className="an__note">τα ονόματα είναι παράδειγμα</p>}
    </Card>
  );
}
