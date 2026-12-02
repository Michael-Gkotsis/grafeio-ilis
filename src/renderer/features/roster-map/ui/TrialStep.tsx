// The «Δοκιμή» step of the roster of another unit: what would be read and written with today's data.
//
// Purpose: `TrialStep` shows the result of `rosterTrial`: how many people were read, how many are new or changed, the
//   status words and ΙΛΗ values that are not known, what is written into the file, and the warnings.
// Does NOT: run the trial (the dialog does) or write anything.
// Owner layer: renderer/features/roster-map. Imports shared/ui and core only.
// Why: ported from main (#372, src/renderer/screens/rosterMap.ts).
// Covering test: test/roster-unit.test.ts.
import type { Trial } from '../../../../core/excel-in/rosterUnitModel';
import { Alert, Badge } from '../../../shared/ui';

/** The badges at the top: people read, soldiers and cadre, ranks waiting for an answer, places without a name. */
function Summary({ t }: { t: Trial }) {
  return (
    <div className="tm__sum">
      <Badge tone="ok">{t.people} άτομα διαβάστηκαν</Badge>
      <Badge tone="info">
        {t.soldier} στρατιώτες · {t.cadre} στελέχη
      </Badge>
      {t.asked > 0 && <Badge tone="bad">{t.asked} περιμένουν απάντηση για τον βαθμό</Badge>}
      <Badge tone="outline">{t.vacant} θέσεις χωρίς όνομα</Badge>
    </div>
  );
}

/** The card «Τι θα διαβαστεί». */
function ReadCard({ t }: { t: Trial }) {
  return (
    <section className="ui-card">
      <div className="ui-card__head">
        <h2>Τι θα διαβαστεί</h2>
      </div>
      <div className="ui-card__body">
        <p className="note">
          {t.add} νέοι στρατιώτες · {t.change} με αλλαγές · {t.same} ίδιοι
          {t.missing
            ? ' · ' +
              t.missing +
              ' της εφαρμογής δεν είναι στο αρχείο (φαίνονται στο «Τι θα αλλάξει», δεν αλλάζει κάτι χωρίς δική σου επιβεβαίωση)'
            : ''}
        </p>
        {t.status.length > 0 && (
          <p className="note">Κατάσταση (πληροφορία): {t.status.map((s) => s.label + ' ' + s.n).join(' · ')}</p>
        )}
        {t.unknownStatus.length > 0 && (
          <p className="txt-bad">Λέξεις κατάστασης που δεν ξέρω: {t.unknownStatus.join(', ')}</p>
        )}
        {t.unknownSub.length > 0 && (
          <p className="txt-bad">Τιμές ΙΛΗ χωρίς Λόχο / Ίλα: {t.unknownSub.join(', ')} (δεν αλλάζουν)</p>
        )}
        {t.noName > 0 && (
          <p className="txt-bad">
            {t.noName} στρατιώτες με ονοματεπώνυμο που δεν χωρίζεται με σιγουριά: δεν διαβάστηκαν
          </p>
        )}
        {t.stopped && <p className="note">Η ανάγνωση σταμάτησε: {t.stopped}</p>}
      </div>
    </section>
  );
}

/** The card «Τι θα γραφτεί στο αρχείο». */
function WriteCard({ t }: { t: Trial }) {
  return (
    <section className="ui-card">
      <div className="ui-card__head">
        <h2>Τι θα γραφτεί στο αρχείο</h2>
      </div>
      <div className="ui-card__body">
        <p className="note">
          Μόνο οι στήλες που αντιστοίχισες, μόνο σε γραμμές στρατιωτών που ταιριάζουν και μόνο ό,τι άλλαξε στην
          εφαρμογή· κελί με δικό σου κείμενο δεν αγγίζεται. Νέος στρατιώτης μπαίνει στην επόμενη κενή αριθμημένη γραμμή.
          Γραμμές δεν σβήνονται.
        </p>
        {t.derived.map((d) => (
          <p key={d.name} className="note">
            Φύλλο «{d.name}» ({d.role === 'abs' ? 'απόντες' : 'παρόντες'}, {d.rows} άτομα):{' '}
            {d.refill ? 'θα ξαναγεμίζει η κατάσταση και η ΙΛΗ' : 'δεν πειράζεται'}
          </p>
        ))}
        {t.warnings.length > 0 && (
          <Alert tone="warn">
            <div>
              <b>Προειδοποιήσεις</b>
              <ul className="tm__issues">
                {t.warnings.slice(0, 6).map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          </Alert>
        )}
      </div>
    </section>
  );
}

/** The step; «Γίνεται η δοκιμή…» while the trial runs. */
export function TrialStep({ trial }: { trial: Trial | null }) {
  if (!trial) return <p className="note">Γίνεται η δοκιμή…</p>;
  return (
    <div className="tm">
      <Summary t={trial} />
      <ReadCard t={trial} />
      <WriteCard t={trial} />
    </div>
  );
}
