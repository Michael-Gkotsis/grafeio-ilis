// Έντυπα › «Τα έντυπά μου»: one row for each saved form (its name, the form in words, when it last came out, one main
// button and «Περισσότερα ▾» for the rare actions), and the ready examples under the rows.
// Purpose: `MineTab`.
// Does NOT: hold state or run anything (model/useReportsList.ts) or write the words of a row (model/listView.ts).
// Owner layer: renderer/pages/reports. Why: the old table had 7 buttons on each row and the form in three columns
//   (Έντυπα redesign, plan section 5, picture 17; UX v2 rules R2 and R12).
// Covering test: test/screens-main.test.ts, test/reports-list.test.ts.
import { headName, headPickOf, headPickShown } from '../../../../shared/docHead';
import { editForm, newForm } from '../../../../shared/repPage';
import type { PRESETS, Report } from '../../../../shared/reports';
import { sigsSaved, sigsText } from '../../../../shared/sigs';
import { Badge, Button, Icon, MoreMenu, type MoreSection } from '../../../shared/ui';
import { formWords, lastWords } from '../model/listView';
import { shownPresets } from '../model/repShown';
import { staleForms, staleOf } from '../model/staleOwn';
import { needsAsk } from '../model/text';
import type { ReportsList } from '../model/useReportsList';

const SIGS_TIP =
  'Αλλάζεις, προσθέτεις ή αλλάζεις σειρά πριν βγει, ή σέρνεις κεφαλίδα, τίτλο και υπογραφές αλλού («Θέσεις στο χαρτί…»).';

/** The rare actions of a form, for its «Περισσότερα ▾». */
function rowMenu(m: ReportsList, r: Report): MoreSection[] {
  const { state, hids, setSigFor, setHeadFor, setHist, copy, setDelAsk } = m;
  const sigs = r.sigs ?? sigsSaved(state.settings, 'reports');
  const heads = headPickOf(state.settings, 'reports', r.hdId);
  const head = hids[r.id] && heads.on.includes(hids[r.id] as string) ? (hids[r.id] as string) : heads.def;
  return [
    {
      key: 'paper',
      rows: [
        {
          key: 'sigs',
          label: 'Υπογραφές στο χαρτί…',
          value: sigs.length ? sigs.length + (sigs.length === 1 ? ' υπογραφή' : ' υπογραφές') : 'καμία',
          tip: 'Τώρα' + (r.sigs ? ' (δικές του)' : '') + ': ' + sigsText(sigs) + '. ' + SIGS_TIP,
          onClick: () => setSigFor(r),
        },
        ...(headPickShown(heads)
          ? [
              {
                key: 'head',
                label: 'Επικεφαλίδα την επόμενη φορά…',
                value: headName(state.settings, head),
                tip: 'Αλλάζει μόνο για την επόμενη φορά που θα βγει',
                onClick: () => setHeadFor(r),
              },
            ]
          : []),
        {
          key: 'hist',
          label: 'Ιστορικό…',
          tip: 'Πότε βγήκε και ποιοι μπήκαν. Το βγάζεις ξανά ίδιο αν χαθεί το χαρτί.',
          onClick: () => setHist(r),
        },
        {
          key: 'copy',
          label: 'Φτιάξε άλλο ένα σαν αυτό',
          tip: 'Ίδιο έντυπο με άλλο όνομα, για να αλλάξεις κάτι',
          onClick: () => copy(r),
        },
      ],
    },
    {
      key: 'del',
      rows: [{ key: 'del', label: 'Σβήσε το έντυπο…', danger: true, onClick: () => setDelAsk({ r }) }],
    },
  ];
}

// «παλιά υπογραφή» / «παλιά επικεφαλίδα»: the form keeps its own list or header and Ρυθμίσεις say another (P-214)
function staleMarks(r: Report, st: ReportsList['state']['settings']) {
  const s = staleOf(r, st);
  if (!s.sigs && !s.head) return null;
  return (
    <span className="replist-row__say">
      {s.sigs && (
        <Badge tone="warn" data-tip="Το έντυπο έχει δικές του υπογραφές, διαφορετικές από των Ρυθμίσεων">
          παλιά υπογραφή
        </Badge>
      )}{' '}
      {s.head && (
        <Badge tone="warn" data-tip="Το έντυπο έχει δική του επικεφαλίδα, όχι την τωρινή (★) των Ρυθμίσεων">
          παλιά επικεφαλίδα
        </Badge>
      )}
    </span>
  );
}

// the one button of the list: all the forms with a mark take the settings back, after a question
function staleBar({ shown, state, setStaleAsk }: ReportsList) {
  const list = staleForms(shown, state.settings);
  if (!list.length) return null;
  return (
    <div className="replist-sec__say">
      <Button size="sm" variant="outline" onClick={() => setStaleAsk(list)}>
        {'Βάλε σε όλα τα τωρινά (' + list.length + ')'}
      </Button>
    </div>
  );
}

/** One saved form: line 1 its name and buttons, line 2 the form in words, line 3 when it last came out. */
function formRow(m: ReportsList, r: Report) {
  const { state, tpls, last, today, go, openForm } = m;
  const asks = needsAsk(r);
  return (
    <li key={r.id} className="replist-row">
      <span className="replist-row__ic" aria-hidden="true">
        A4
      </span>
      <div className="replist-row__txt">
        <div className="replist-row__top">
          <b className="replist-row__name">{r.name}</b>
          <span className="replist-row__acts">
            <Button
              size="sm"
              onClick={() => go(r)}
              data-tip={
                asks
                  ? 'Ρωτά πρώτα τη μέρα' + (r.rec ? '' : ' ή ποιοι μπαίνουν')
                  : 'Βγαίνει τώρα, για ' + (r.day === 'tomorrow' ? 'αύριο' : 'σήμερα')
              }
            >
              {asks ? 'Βγάλε…' : 'Βγάλε'}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => go(r, true)}
              data-tip="Βγαίνει και ανοίγει η προεπισκόπηση εκτύπωσης"
            >
              {Icon.print}Εκτύπωση
            </Button>
            <Button size="sm" variant="outline" onClick={() => openForm(editForm(r.id))}>
              Άλλαξε
            </Button>
            <MoreMenu small={true} name={'Περισσότερα: ' + r.name} sections={rowMenu(m, r)} />
          </span>
        </div>
        <span className="replist-row__say">{formWords(r, state, tpls)}</span>
        {staleMarks(r, state.settings)}
        <span className="replist-row__say">{lastWords(last[r.id], today)}</span>
      </div>
    </li>
  );
}

// a ready example as a card: one press opens the form page with it
function presetCard({ openForm }: ReportsList, p: (typeof PRESETS)[number]) {
  return (
    <button
      key={p.id}
      type="button"
      className="rep-preset"
      onClick={() => openForm(newForm({ start: 'build', preset: p.id }))}
    >
      <b>{p.name}</b>
      <small>{p.help}</small>
    </button>
  );
}

// no saved form yet: all the ready examples, and the own Excel
function emptyState(m: ReportsList) {
  return (
    <div className="ui-card">
      <div className="rep-empty">
        <h2>Ξεκίνα από ένα υπόδειγμα</h2>
        <p className="muted">
          Φτιάχνεται εδώ, με την κεφαλίδα και τις υπογραφές από τις Ρυθμίσεις. Αλλάζεις ό,τι θέλεις πριν το
          αποθηκεύσεις.
        </p>
        <div className="rep-presets">
          {shownPresets(m.state.settings).map((p) => presetCard(m, p))}
          <button
            type="button"
            className="rep-preset rep-preset--up"
            onClick={() => m.openForm(newForm({ start: 'upload' }))}
          >
            <b>Δικό σου Excel</b>
            <small>Φέρε ένα έντυπο που ήδη έχεις. Η εφαρμογή βρίσκει μόνη της τις στήλες.</small>
          </button>
        </div>
      </div>
    </div>
  );
}

/** The tab «Τα έντυπά μου»: the rows of the forms and three ready examples, or only the examples with no form. */
export function MineTab({ m }: { m: ReportsList }) {
  if (!m.shown.length) return emptyState(m);
  const presets = shownPresets(m.state.settings);
  const rest = Math.max(0, presets.length - 2);
  return (
    <div className="replist">
      {staleBar(m)}
      <ul className="replist-box" aria-label="Τα έντυπά μου">
        {m.shown.map((r) => formRow(m, r))}
      </ul>
      <section className="replist-sec" aria-labelledby="replist-presets-h">
        <h2 className="replist-sec__h" id="replist-presets-h">
          Φτιάξε νέο από έτοιμο υπόδειγμα
        </h2>
        <p className="replist-sec__say">
          Φτιάχνεται εδώ, με την κεφαλίδα και τις υπογραφές από τις Ρυθμίσεις. Αλλάζεις ό,τι θέλεις πριν το
          αποθηκεύσεις.
        </p>
        <div className="replist-presets">
          {presets.slice(0, 2).map((p) => presetCard(m, p))}
          <button type="button" className="rep-preset" onClick={() => m.openForm(newForm())}>
            <b>Όλα τα υποδείγματα ›</b>
            <small>
              {(rest ? 'Άλλα ' + rest + ', ' : '') + (rest ? 'άδειος' : 'Άδειος') + ' πίνακας και δικό σου Excel'}
            </small>
          </button>
        </div>
      </section>
    </div>
  );
}
