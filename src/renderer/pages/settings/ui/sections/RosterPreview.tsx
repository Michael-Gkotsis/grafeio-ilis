// The preview before a roster import: how many soldiers are in the file, what changes, what looks wrong.
// Purpose: `RosterPreview`, shown in «Αρχεία Excel» (Ανάγνωση προσωπικού) and in the Δυναμολόγιο import card.
// Does NOT: read the file (the main process made `pv`) or hold state (model/useRoster.ts).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/sources.ts (Phase 6); the markup, keys and
//   text nodes are exactly what the htm version rendered. The tiles and the lists are plain functions.
// Covering test: test/screens-settings-guide.test.ts.
import type { ChangeEvent } from 'react';
import type { ImportPreview } from '../../../../../shared/api';
import { useStore } from '../../../../shared/model';
import { Alert, Badge, Button } from '../../../../shared/ui';
import { useRoster } from '../../model/useRoster';
import { missingText, nothingChanges, seatsText } from '../../model/rosterView';
import { listNames } from '../../../../../core/commands/importNames';

export interface RosterPreviewProps {
  /** The preview the main process made of the roster file. */
  pv: ImportPreview;
  onDone: () => void;
  onCancel: () => void;
}

/** The five numbers on top. */
function rosterTiles(pv: ImportPreview) {
  return (
    <div className="tiles">
      <div className="tile tile--main">
        <span className="tile__n">{pv.active}</span>
        <span className="tile__l">Σε δύναμη</span>
      </div>
      <div className="tile">
        <span className="tile__n">{pv.added}</span>
        <span className="tile__l">Νέοι</span>
      </div>
      <div className="tile">
        <span className="tile__n">{pv.changes.length}</span>
        <span className="tile__l">Αλλάζουν</span>
      </div>
      <div className="tile">
        <span className="tile__n">{pv.same}</span>
        <span className="tile__l">Ίδιοι</span>
      </div>
      <div className="tile">
        <span className="tile__n">{pv.total - pv.active}</span>
        <span className="tile__l">Εκτός δύναμης</span>
      </div>
    </div>
  );
}

/** The men by name: new, back in the strength, put out by the file, and the rows that match nobody. */
function rosterNames(pv: ImportPreview) {
  const lines: [string, string[], string][] = [
    ['Νέοι', pv.newNames, 'info'],
    ['Ξαναμπαίνουν στη δύναμη', pv.backNames, 'info'],
    ['Βγαίνουν εκτός δύναμης από το φύλλο «ΕΚΤΟΣ ΔΥΝΑΜΗΣ»', pv.outNames, 'info'],
    ['Δεν ταιριάζουν (δεν μπαίνουν στην εφαρμογή· βρες τους στους Στρατιώτες)', pv.unmatched, 'warn'],
  ];
  return lines
    .filter(([, names]) => names.length)
    .map(([title, names, tone]) => (
      <Alert key={title} tone={tone === 'warn' ? 'warn' : 'info'}>
        <span>
          <b>
            {title} ({names.length}):
          </b>{' '}
          {listNames(names)}
        </span>
      </Alert>
    ));
}

/** The columns the app read, and the men in the strength it cannot place: no room, no ΑΣΜ (PR 2.3, P-246). */
function rosterGaps(pv: ImportPreview) {
  const gaps: [string, string[]][] = [
    ['Χωρίς θάλαμο', pv.noRoom || []],
    ['Χωρίς ΑΣΜ', pv.noAsm || []],
  ];
  return (
    <>
      {!!pv.cols?.length && (
        <details className="note">
          <summary>Στήλες που διαβάστηκαν ({pv.cols.length})</summary>
          <p>{pv.cols.join(' · ')}</p>
        </details>
      )}
      {gaps
        .filter(([, names]) => names.length)
        .map(([title, names]) => (
          <Alert key={title} tone="warn">
            <span>
              <b>
                {title} ({names.length}):
              </b>{' '}
              {listNames(names)}
            </span>
          </Alert>
        ))}
    </>
  );
}

/** What the file says: the matching total, the changes (first 120), the warnings and the rows that look wrong. */
function rosterFindings(pv: ImportPreview) {
  return (
    <>
      {pv.declared != null && pv.declared === pv.found && (
        <Alert tone="ok">
          <span>
            ✓ Το Δυναμολόγιο γράφει <b>ΣΥΝΟΛΟ {pv.declared}</b> και βρέθηκαν <b>{pv.found}</b> άτομα. Ταιριάζουν.
          </span>
        </Alert>
      )}
      {pv.changes.length > 0 && (
        <details className="note" open={pv.changes.length <= 12}>
          <summary>Τι αλλάζει ({pv.changes.length})</summary>
          <ul>
            {pv.changes.slice(0, 120).map((c, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: frozen DOM, the list is positional and keyed by index as before
              <li key={i}>
                <b>{c.who}</b>: {c.what}
              </li>
            ))}
          </ul>
          {pv.changes.length > 120 && <p>… και {pv.changes.length - 120} ακόμα</p>}
        </details>
      )}
      {rosterNames(pv)}
      {rosterGaps(pv)}
      {!pv.changes.length && !pv.added && (
        <Alert tone="ok">
          <span>✓ Η εφαρμογή έχει ήδη ό,τι γράφει το Excel για όσους υπάρχουν.</span>
        </Alert>
      )}
      {pv.notRoster && (
        <Alert tone="bad">
          <span>{pv.notRoster}</span>
        </Alert>
      )}
      {!!pv.fixedNames && (
        <Alert tone="info">
          <span>
            {pv.fixedNames === 1 ? 'Διορθώθηκε 1 όνομα' : 'Διορθώθηκαν ' + pv.fixedNames + ' ονόματα'}: αγγλικά γράμματα
            που μοιάζουν με ελληνικά έγιναν ελληνικά.
          </span>
        </Alert>
      )}
      {pv.warnings.map((w) => (
        <Alert key={w} tone="warn">
          <span>{w}</span>
        </Alert>
      ))}
      {pv.skipped.length > 0 && (
        <details className="note">
          <summary>Αγνοήθηκαν {pv.skipped.length} γραμμές που δεν είναι άτομα (σύνολα, επικεφαλίδες)</summary>
          <p>{[...new Set(pv.skipped)].join(' · ')}</p>
        </details>
      )}
      {pv.suspicious.length > 0 && (
        <Alert tone="warn">
          <span>
            {pv.suspicious.length}
            {' γραμμές δεν έχουν ούτε ΑΣΜ, ούτε τηλέφωνο, ούτε θάλαμο. Είναι σίγουρα άτομα; '}
            {pv.suspicious.slice(0, 12).join(' · ')}
            {pv.suspicious.length > 12 ? ' …' : ''}
          </span>
        </Alert>
      )}
    </>
  );
}

/** The preview with its two boxes, the buttons and the error line. */
export function RosterPreview({ pv, onDone, onCancel }: RosterPreviewProps) {
  const { deact, setDeact, okd, setOkd, onlyIn, setOnlyIn, busy, err, doubt, go } = useRoster(pv, onDone);
  const { state } = useStore();
  const same = nothingChanges(pv, deact);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div>
        <span className="plan__fn">{pv.file}</span>
        {pv.essos && (
          <>
            {' '}
            <Badge tone="info">ΕΣΣΟ {pv.essos}</Badge>
          </>
        )}
      </div>
      {rosterTiles(pv)}
      {rosterFindings(pv)}
      {doubt && (
        <label className="rule">
          <input
            type="checkbox"
            className="ui-check"
            checked={okd}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setOkd(e.target.checked)}
          />
          <span>
            <b>Το έλεγξα, συνέχισε</b>
            <small>Χρειάζεται επειδή κάτι δεν ταιριάζει παραπάνω.</small>
          </span>
        </label>
      )}
      {state.people.length > 0 && (
        <label className="rule">
          <input
            type="checkbox"
            className="ui-check"
            checked={deact}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setDeact(e.target.checked)}
          />
          <span>
            <b>Όσοι δεν είναι στο αρχείο → εκτός δύναμης</b>
            <small>
              {missingText(pv, deact)} {seatsText(pv, deact)}
            </small>
          </span>
        </label>
      )}
      {state.people.length > 0 && !!pv.outNew && (
        <label className="rule">
          <input
            type="checkbox"
            className="ui-check"
            checked={onlyIn}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setOnlyIn(e.target.checked)}
          />
          <span>
            <b>Μόνο όσοι είναι σε δύναμη</b>
            <small>
              {onlyIn
                ? pv.outNew + ' άτομα που το αρχείο έχει εκτός δύναμης και δεν υπάρχουν στην εφαρμογή δεν μπαίνουν.'
                : pv.outNew + ' άτομα εκτός δύναμης του αρχείου μπαίνουν στην εφαρμογή ως εκτός δύναμης.'}
            </small>
          </span>
        </label>
      )}
      <div style={{ display: 'flex', gap: '8px' }}>
        <Button variant="outline" onClick={onCancel}>
          Άκυρο
        </Button>
        <Button
          disabled={busy || same || (doubt && !okd)}
          why={same ? 'Το αρχείο δεν αλλάζει τίποτα' : 'Τσέκαρε πρώτα «Το έλεγξα, συνέχισε»'}
          onClick={go}
        >
          {same
            ? 'Δεν αλλάζει τίποτα'
            : 'Εισαγωγή ' + (pv.total - (state.people.length > 0 && onlyIn ? pv.outNew || 0 : 0)) + ' ατόμων'}
        </Button>
      </div>
      <span className="note">
        Πριν την εισαγωγή κρατιέται αντίγραφο της βάσης. Αναιρείται από το Ιστορικό. Από εκεί και πέρα οι διορθώσεις σου
        στα άτομα γράφονται και στο ίδιο αρχείο (ρυθμίζεται στα «Αρχεία Excel»).
      </span>
      {err && (
        <Alert tone="bad">
          <span>{err}</span>
        </Alert>
      )}
    </div>
  );
}
