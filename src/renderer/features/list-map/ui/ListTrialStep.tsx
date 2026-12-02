// The «Δοκιμή» step of the lists of another unit: what would be written with today's data.
//
// Purpose: `ListTrialStep` shows the result of `listTry`: how many people go in, how many cells are written, what is refused,
//   the lines that would be written, the rooms check and the warnings.
// Does NOT: run the trial (the dialog does) or write anything.
// Owner layer: renderer/features/list-map. Imports shared/ui and core only.
// Why: ported from main (#371, src/renderer/screens/listMap.ts).
// Covering test: test/unit-lists.test.ts (`listTry`); the dialog is driven by hand.
import type { ListTryRes } from '../../../../core/excel-in/listMap';
import { Alert, Badge } from '../../../shared/ui';

/** The step. `trial` null = the trial is running. */
export function ListTrialStep({ trial: t }: { trial: ListTryRes | null }) {
  if (!t) return <p className="note">Γίνεται η δοκιμή…</p>;
  return (
    <div className="tm">
      <div className="tm__sum">
        <Badge tone={t.placed ? 'ok' : 'warn'}>
          {t.placed} {t.placed === 1 ? 'άτομο μπαίνει' : 'άτομα μπαίνουν'}
        </Badge>
        <Badge tone="info">{t.written} κελιά θα γραφτούν</Badge>
        {t.unplaced.length > 0 && <Badge tone="bad">{t.unplaced.length} χωρίς θέση στο αρχείο</Badge>}
        {t.kept > 0 && <Badge tone="outline">{t.kept} κελιά μένουν όπως είναι</Badge>}
      </div>
      {t.lines.length > 0 && (
        <section className="ui-card">
          <div className="ui-card__head">
            <h2>Τι θα γραφτεί σήμερα</h2>
          </div>
          <div className="ui-card__body">
            <ul className="tm__issues">
              {t.lines.slice(0, 40).map((l) => (
                <li key={l.label + '|' + l.text}>
                  <b>{l.label}</b>: {l.text}
                </li>
              ))}
              {t.lines.length > 40 ? <li>… και {t.lines.length - 40} ακόμα</li> : null}
            </ul>
          </div>
        </section>
      )}
      {t.rooms.length > 0 && (
        <section className="ui-card">
          <div className="ui-card__head">
            <h2>Θαλαμιζόμενοι</h2>
          </div>
          <div className="ui-card__body">
            <ul className="tm__issues">
              {t.rooms.map((r) => (
                <li key={r.sheet + '|' + r.keys + '|' + r.checked}>
                  {r.keys} κλειδιά · οι τύποι της μονάδας βρήκαν {r.matched} από {r.checked} κελιά
                  {r.unevaluated ? ' (' + r.unevaluated + ' δεν ελέγχθηκαν)' : ''}
                  {r.mismatches.length ? ' · δεν βρέθηκαν: ' + r.mismatches.slice(0, 5).join(', ') : ''}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      {t.warnings.length > 0 && (
        <Alert tone="warn">
          <div>
            <b>Προειδοποιήσεις</b>
            <ul className="tm__issues">
              {t.warnings.slice(0, 12).map((w) => (
                <li key={w}>{w}</li>
              ))}
              {t.warnings.length > 12 ? <li>… και {t.warnings.length - 12} ακόμα</li> : null}
            </ul>
          </div>
        </Alert>
      )}
    </div>
  );
}
