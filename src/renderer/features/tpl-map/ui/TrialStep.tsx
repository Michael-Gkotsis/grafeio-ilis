// The «Δοκιμή» step: a trial fill of the unit's template with today's data, shown as a table, before anything is saved.
//
// Purpose: `TrialStep` shows the numbers as they would come out (written by the app, counted by the form's own formula,
//   or a stale number of the form), the check against the form's formulas and everything that is not written.
// Does NOT: write a file (the trial runs in memory) or save the mapping.
// Owner layer: renderer/features/tpl-map. Imports shared/ui and core only.
// Why: ported from main (#349–#351, src/renderer/screens/tplMap.ts). The user sees what is NOT written before the
//   first real output.
// Covering test: test/tpl-map-screen.test.ts.
import type { ReactNode } from 'react';
import type { TryRes } from '../../../../core/excel-in/tplMap';
import { HK } from '../../../../core/model/unit';
import { cx } from '../../../shared/lib/cx';
import { Alert, Badge, Button } from '../../../shared/ui';

/** Props of `TrialStep`. `trial` is null until a trial ran. */
export interface TrialStepProps {
  trial: TryRes | null;
  busy: boolean;
  onTry: () => void;
  onRestore: () => void;
}

const STALE_TIP = 'Αριθμός που έμεινε από παλιά στο έντυπο. Δεν είναι σημερινός και δεν γράφεται.';

/** The numbers as they will come out: written, counted by a formula of the form, or stale. */
function NumbersCard({ trial }: { trial: TryRes }) {
  const staleN = trial.rows.reduce((a, r) => a + r.cells.filter((c) => c.how === 'stale').length, 0);
  return (
    <section className="ui-card">
      <div className="ui-card__head">
        <h2>Τα νούμερα όπως θα βγουν (φύλλο «{trial.front}»)</h2>
      </div>
      <div className="tm__scroll tm__scroll--flat">
        <table className="tm__tbl tm__tbl--num">
          <thead>
            <tr>
              <th scope="col" className="tm__corner">
                ΓΡΑΜΜΗ
              </th>
              {trial.head.map((h) => (
                <th key={h.ref} scope="col" className="tm__h">
                  <span>
                    <b>{h.ref}</b> {h.text}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {trial.rows.map((r) => (
              <tr key={r.ref} className={cx(r.total && 'is-total')}>
                <th scope="row" className="tm__rl">
                  <span>{r.label}</span>
                  {r.skipped && <small className="txt-bad"> δεν γράφεται: {r.skipped}</small>}
                </th>
                {r.cells.map((c, i) => (
                  <td
                    // biome-ignore lint/suspicious/noArrayIndexKey: the cells of a row have no id; the order never changes
                    key={i}
                    className={cx(
                      'tm__num',
                      c.how === 'written' && 'is-written',
                      c.how === 'formula' && 'is-formula',
                      c.how === 'stale' && 'is-stale',
                    )}
                    title={c.how === 'stale' ? STALE_TIP : undefined}
                  >
                    {c.v == null ? '' : c.v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note tm__legend">
        <span className="tm__sw is-written" /> γράφεται από την εφαρμογή · <span className="tm__sw is-formula" /> το
        μετρά ο τύπος του εντύπου · <span className="tm__sw is-stale" /> αριθμός που έμεινε από παλιά στο έντυπο, ΔΕΝ
        είναι σημερινός και δεν γράφεται
      </p>
      {staleN > 0 && (
        <p className="tm__stale-note">
          Σε {staleN} κελιά συνόλων το έντυπο έχει γραμμένο αριθμό από παλιά (με πλάγια γράμματα και διακεκομμένη
          γραμμή). Η εφαρμογή δεν τα γράφει: μην τα πάρεις για σημερινά.
        </p>
      )}
    </section>
  );
}

/** A short list of the first twelve items of a problem, under a small title. */
function Issues({ title, items }: { title: string; items: { key: string; text: ReactNode }[] }) {
  if (!items.length) return null;
  return (
    <>
      <h3 className="tm__h3">{title}</h3>
      <ul className="tm__issues">
        {items.slice(0, 12).map((x) => (
          <li key={x.key}>{x.text}</li>
        ))}
      </ul>
    </>
  );
}

/** The check against the formulas of the form, and what is not written. */
function ChecksRow({ trial }: { trial: TryRes }) {
  const bad = trial.cross.mismatches.length;
  const open = trial.unmappedCols.length + trial.unmappedRows.length + trial.refused.length;
  return (
    <div className="tm__cols">
      <section className="ui-card tm__half">
        <div className="ui-card__head">
          <h2>Έλεγχος με τους τύπους του εντύπου</h2>
        </div>
        <div className="ui-card__body">
          {trial.cross.checked === 0 ? (
            <p className="note">Το έντυπο δεν έχει τύπους που να ελέγχονται.</p>
          ) : bad === 0 ? (
            <p className="tm__ok">
              Και τα {trial.cross.matched} κελιά με τύπους βγάζουν τον ίδιο αριθμό με την εφαρμογή.
            </p>
          ) : (
            <>
              <p className="txt-bad">
                {bad} κελιά με τύπους βγάζουν άλλον αριθμό από την εφαρμογή. Δες αν κάποια στήλη ή γραμμή είναι
                αντιστοιχισμένη λάθος.
              </p>
              <ul className="tm__issues">
                {trial.cross.mismatches.slice(0, 12).map((m) => (
                  <li key={m.ref}>
                    Κελί {m.ref}: η εφαρμογή {m.expected}, ο τύπος του εντύπου {m.got || 'κενό'}
                  </li>
                ))}
              </ul>
            </>
          )}
          {trial.cross.unevaluated > 0 && (
            <p className="note">
              {trial.cross.unevaluated} κελιά έχουν τύπους που η εφαρμογή δεν μπορεί να υπολογίσει: δεν ελέγχονται.
            </p>
          )}
        </div>
      </section>
      <section className="ui-card tm__half">
        <div className="ui-card__head">
          <h2>Τι δεν γράφεται</h2>
        </div>
        <div className="ui-card__body">
          {!open && <p className="tm__ok">Τίποτα δεν μένει απέξω.</p>}
          <Issues
            title="Στήλες χωρίς αντιστοίχιση"
            items={trial.unmappedCols.map((x) => ({
              key: x.ref,
              text: x.ref + ' «' + (x.text || 'χωρίς επικεφαλίδα') + '»' + (x.hasData ? ' · έχει στοιχεία' : ''),
            }))}
          />
          <Issues
            title="Γραμμές χωρίς αντιστοίχιση"
            items={trial.unmappedRows.map((x) => ({
              key: x.ref,
              text: 'Γραμμή ' + x.ref + ' «' + x.text + '»' + (x.hasData ? ' · έχει στοιχεία' : ''),
            }))}
          />
          <Issues
            title="Κελιά που δεν γράφτηκαν"
            items={trial.refused.map((x) => ({ key: x.ref, text: 'Κελί ' + x.ref + ': ' + x.why }))}
          />
        </div>
      </section>
    </div>
  );
}

/** The back side of the trial: how many lines of each section are written. */
function BackCard({ back }: { back: TryRes['back'] }) {
  return (
    <section className="ui-card">
      <div className="ui-card__head">
        <h2>Πίσω όψη</h2>
      </div>
      <div className="ui-card__body">
        <ul className="tm__issues">
          {back.map((x) => (
            <li key={x.name}>
              {x.name}: {x.entries} {x.entries === 1 ? 'εγγραφή' : 'εγγραφές'}, γράφονται {x.placed}
              {x.moved ? ', ' + x.moved + ' στη σελίδα συνέχειας' : ''}
              {x.unplaced ? ', ' + x.unplaced + ' ΔΕΝ χωράνε' : ''}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** The step. */
export function TrialStep({ trial, busy, onTry, onRestore }: TrialStepProps) {
  if (busy && !trial) return <p className="note">Γίνεται το δοκιμαστικό γέμισμα με τα σημερινά…</p>;
  if (!trial)
    return (
      <div className="tm">
        <p>
          Το δοκιμαστικό γέμισμα γεμίζει ένα αντίγραφο στη μνήμη με τα σημερινά στοιχεία. Δεν αλλάζει κανένα αρχείο.
        </p>
        <div>
          <Button onClick={onTry}>Δοκιμαστικό γέμισμα με τα σημερινά</Button>
        </div>
      </div>
    );
  const hasData = trial.unmappedCols.filter((x) => x.hasData);
  return (
    <div className="tm">
      <div className="tm__sum">
        <Badge tone="ok">{trial.written} κελιά γράφονται</Badge>
        {trial.kept > 0 && <Badge tone="info">{trial.kept} τα μετρά το ίδιο το έντυπο</Badge>}
        {trial.refused.length > 0 && <Badge tone="warn">{trial.refused.length} δεν γράφονται</Badge>}
        {hasData.length > 0 && <Badge tone="bad">{hasData.length} στήλες με στοιχεία δεν αντιστοιχίστηκαν</Badge>}
        <Button size="sm" variant="outline" onClick={onTry}>
          Ξανά
        </Button>
      </div>
      {trial.front == null ? (
        <Alert tone="bad">
          <span>Δεν βρέθηκε πίνακας {HK()} στο αρχείο. Δεν γράφεται τίποτα.</span>
        </Alert>
      ) : (
        <NumbersCard trial={trial} />
      )}
      <ChecksRow trial={trial} />
      {trial.back && trial.back.length > 0 && <BackCard back={trial.back} />}
      {trial.fixes.length > 0 && (
        <Alert tone="warn">
          <div className="tm__fix">
            <span>
              Σε {trial.fixes.length} κελιά των συνόλων υπάρχουν αριθμοί στη θέση του τύπου (π.χ. {trial.fixes[0].ref}).
              Η εφαρμογή γράφει η ίδια τα σύνολα. Αν θες το έντυπο να τα ξαναβγάζει μόνο του, μπορείς να αποθηκεύσεις
              ένα <b>αντίγραφο</b> με τους τύπους πίσω· το αρχικό αρχείο δεν αλλάζει.
            </span>
            <Button variant="outline" onClick={onRestore}>
              Επαναφορά τύπων σε αντίγραφο…
            </Button>
          </div>
        </Alert>
      )}
      {trial.data && (
        <p className="note">
          Φύλλο «{trial.data.sheet}»: γράφονται {trial.data.rows} άτομα
          {trial.data.unwritable ? ', ' + trial.data.unwritable + ' δεν γράφονται (δες τις προειδοποιήσεις)' : ''}.
        </p>
      )}
      {trial.warnings.length > 0 && (
        <Alert tone="warn">
          <div>
            <b>Προειδοποιήσεις</b>
            <ul className="tm__issues">
              {trial.warnings.slice(0, 10).map((w, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: the same warning text may repeat; the list never reorders
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        </Alert>
      )}
    </div>
  );
}
