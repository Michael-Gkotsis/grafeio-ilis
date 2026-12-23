// The «Αρχεία Excel» alert of «Σήμερα».
// Purpose: `SourcesAlert` says which Excel files need attention (not found, waiting for a column map, changed outside the
//   app, open in Excel…), with the «Δες τα» link to Αρχεία Excel. No Δυναμολόγιο linked is no alert (M3, 17/12).
// Does NOT: judge the status (model/view.ts) or fetch it (model/useSourceStatus.ts).
// Owner layer: renderer/widgets/sources-alert. Why: moved verbatim from screens/srcStatus.ts (Phase 5.3c part 2).
// Covering test: test/screens-main.test.ts (Σήμερα), test/sources.test.ts.
import { useEffect } from 'react';
import { usePrefs } from '../../../shared/lib/prefs';
import { useNav, useStore } from '../../../shared/model';
import { Alert, Button } from '../../../shared/ui';
import { useSourceStatus } from '../model/useSourceStatus';
import { alertSig, openSources, sourceAlertDetails, sourceAlertLines } from '../model/view';

// Για το «Σήμερα»: τι θέλει προσοχή στα αρχεία, ανά αρχείο (το Δυναμολόγιο έχει συνήθως πολλά είδη)
export function SourcesAlert() {
  const { state, today } = useStore();
  // without the files of a closed function; an error that can lose data stays
  const st = openSources(useSourceStatus(), state.settings);
  const nav = useNav();
  const go = () => nav.go('templates', { tab: 'files' });
  const lines = sourceAlertLines(st, today);
  // P-163 a, P-265 a: the line says «Πάτα «Νέος μήνας»»; here is the button that opens that window (Αρχεία Excel does it at once)
  const duties = st.sources.find((x) => x.kind === 'duties');
  const newMonth = !!duties?.month && duties.month < today.slice(0, 7) && !duties.monthSheet;
  const details = sourceAlertDetails(st);
  const { prefs, set } = usePrefs();
  // M3 (Michael 17/12): soldiers in the app and no linked Δυναμολόγιο is a normal office, so it is no alert
  const sig = alertSig(lines, details);
  // «Κλείσε» (M-05): it stays closed until the alert says something else; when nothing is wrong the mark is forgotten,
  // so the same trouble later shows again
  const quiet = !!sig && prefs.srcSeen === sig;
  useEffect(() => {
    if (st.loaded && !sig && prefs.srcSeen) set('srcSeen', undefined);
  }, [st.loaded, sig, prefs.srcSeen, set]);
  const close = (
    <Button variant="ghost" size="sm" onClick={() => set('srcSeen', sig)}>
      Κλείσε
    </Button>
  );
  if (quiet) return null;
  if (!lines.length) return null;
  return (
    <div className="srcalert">
      <Alert tone="warn">
        <span>
          <b>Αρχεία Excel.</b>{' '}
          {lines.length === 1 ? (
            lines[0]
          ) : (
            <ul className="srcalert__list">
              {lines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          )}{' '}
          {newMonth && (
            <>
              <Button variant="link" onClick={() => nav.go('templates', { tab: 'files', srcGo: 'month' })}>
                Νέος μήνας
              </Button>{' '}
            </>
          )}
          <Button variant="link" onClick={go}>
            Δες τα
          </Button>{' '}
          {close}
          {details.length > 0 && (
            <details className="note">
              <summary>Λεπτομέρειες</summary>
              {details.map((d) => (
                <div key={d}>{d}</div>
              ))}
            </details>
          )}
        </span>
      </Alert>
    </div>
  );
}
