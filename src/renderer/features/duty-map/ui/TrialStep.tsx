// The «Δοκιμή» step of the duty check of another unit: what would be read and written with today's data.
//
// Purpose: `TrialStep` shows the result of `dutyTrial`: how many people were found, what each code means, what passes
//   into the app and what is written into the file (and the warnings).
// Does NOT: run the trial (the dialog does) or write anything.
// Owner layer: renderer/features/duty-map. Imports shared/ui and core only.
// Why: ported from main (#370, src/renderer/screens/dutyMap.ts).
// Covering test: test/duty-unit-grid.test.ts.
import type { Trial } from '../../../../core/excel-in/dutyGrid';
import { Alert, Badge } from '../../../shared/ui';

/** The badges at the top: people found, days and cells, numbers that are not read. */
function Summary({ t }: { t: Trial }) {
  return (
    <div className="tm__sum">
      <Badge tone={t.people.matched === t.people.rows ? 'ok' : 'warn'}>
        {t.people.matched} από {t.people.rows} άτομα βρέθηκαν στην εφαρμογή
      </Badge>
      <Badge tone="info">
        {t.days} μέρες · {t.cells} κελιά με κάτι γραμμένο
      </Badge>
      {t.numbers > 0 && <Badge tone="outline">{t.numbers} κελιά με αριθμό: δεν διαβάζονται</Badge>}
    </div>
  );
}

/** The card «Τι σημαίνουν τα κελιά»: the count of cells by meaning, and the codes that are not read. */
function MeaningCard({ t }: { t: Trial }) {
  return (
    <section className="ui-card tm__half">
      <div className="ui-card__head">
        <h2>Τι σημαίνουν τα κελιά</h2>
      </div>
      <div className="ui-card__body">
        {t.meanings.length ? (
          <ul className="tm__issues">
            {t.meanings.map((m) => (
              <li key={m.label}>
                {m.label}: {m.n}
              </li>
            ))}
          </ul>
        ) : (
          <p className="note">Κανένας κωδικός ακόμα.</p>
        )}
        {t.read.unknown.length > 0 && (
          <p className="txt-bad">
            Δεν διαβάζονται (άγνωστοι κωδικοί): {t.read.unknown.slice(0, 12).join(', ')}
            {t.read.unknown.length > 12 ? '…' : ''}
          </p>
        )}
      </div>
    </section>
  );
}

/** The card «Τι θα διαβαστεί»: what passes into the app, and the rows without a person. */
function ReadCard({ t }: { t: Trial }) {
  return (
    <section className="ui-card tm__half">
      <div className="ui-card__head">
        <h2>Τι θα διαβαστεί</h2>
      </div>
      <div className="ui-card__body">
        <p className="note">
          {t.read.adds} υπηρεσίες περνούν στην εφαρμογή · {t.read.same} μέρες ίδιες
          {t.read.future ? ' · ' + t.read.future + ' μέλλουσες (δεν περνούν)' : ''}
          {t.read.errors ? ' · ' + t.read.errors + ' μέρες με λάθος' : ''}
        </p>
        {t.people.unmatched.length > 0 && (
          <>
            <h3 className="tm__h3">Γραμμές χωρίς άτομο στην εφαρμογή (δεν δημιουργούνται μόνες τους)</h3>
            <ul className="tm__issues">
              {t.people.unmatched.slice(0, 8).map((x) => (
                <li key={x}>{x}</li>
              ))}
              {t.people.unmatched.length > 8 ? <li>… και {t.people.unmatched.length - 8} ακόμα</li> : null}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

/** The card «Τι θα γραφτεί στο αρχείο»: the cells, the warnings and the people without a row. */
function WriteCard({ t }: { t: Trial }) {
  return (
    <section className="ui-card">
      <div className="ui-card__head">
        <h2>Τι θα γραφτεί στο αρχείο</h2>
      </div>
      <div className="ui-card__body">
        <p className="note">
          {t.write.cells} κελιά ημερών για {t.write.people} άτομα, με τους κωδικούς της μονάδας. Στήλες συνόλων, τύποι
          και κελιά με δικό σου κείμενο δεν αγγίζονται.
        </p>
        {t.write.warn.length > 0 && (
          <Alert tone="warn">
            <div>
              <b>Προειδοποιήσεις</b>
              <ul className="tm__issues">
                {t.write.warn.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          </Alert>
        )}
        {t.write.notFound.length > 0 && (
          <p className="note">Άτομα με υπηρεσίες χωρίς γραμμή στο φύλλο: {t.write.notFound.slice(0, 8).join(', ')}</p>
        )}
      </div>
    </section>
  );
}

/** The step; `trial` null = the trial is running. */
export function TrialStep({ trial: t }: { trial: Trial | null }) {
  if (!t) return <p className="note">Γίνεται η δοκιμή…</p>;
  return (
    <div className="tm">
      <Summary t={t} />
      {!t.month && (
        <Alert tone="warn">
          <span>
            Δεν βρέθηκε ο μήνας στον τίτλο του φύλλου: διάλεξέ τον όταν πατήσεις «Ανανέωση από Excel». Δεν μπορεί να
            γίνει δοκιμή ανάγνωσης και εγγραφής χωρίς μήνα.
          </span>
        </Alert>
      )}
      <div className="tm__cols">
        <MeaningCard t={t} />
        <ReadCard t={t} />
      </div>
      <WriteCard t={t} />
    </div>
  );
}
