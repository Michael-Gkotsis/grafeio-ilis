// Έντυπα: the two tabs of the list, «Τα έντυπά μου» (one row per saved form, with its buttons, and the ready
// examples) and «Τα Excel που έφερα» (one row per template).
// Purpose: `readyTab`, `tplsTab`.
// Does NOT: hold state or run anything (model/useReportsList.ts).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup (plain
//   functions called as `{part(m)}`, so the element tree is the one the screen always had).
// Covering test: test/screens-main.test.ts, test/status-fix.test.ts.
import { newForm, editForm } from '../../../../shared/repPage';
import { PRESETS, pickText, type RepTpl, type Report } from '../../../../shared/reports';
import { sigsSaved, sigsText } from '../../../../shared/sigs';
import { hasVals, noPeople } from '../../../../shared/values';
import { HeadPick } from '../../../entities/doc-head';
import { Button, Icon } from '../../../shared/ui';
import { kindLbl, lastTxt, needsAsk, outText } from '../model/text';
import type { ReportsList } from '../model/useReportsList';

// the name of the form, its template and where it goes, and the header for the next time
function nameCell({ tpls, hids, setHids }: ReportsList, r: Report) {
  return (
    <td>
      <b>{r.name}</b>
      <small>
        {tpls.find((t) => t.id === r.tpl)?.name || 'χωρίς πρότυπο'}
        {' · '}
        {outText(r)}
        {r.day === 'tomorrow' ? ' · για αύριο' : r.day === 'ask' ? ' · ρωτά μέρα' : ''}
      </small>
      <HeadPick
        form="reports"
        own={r.hdId}
        value={hids[r.id]}
        onChange={(v) => setHids((h) => ({ ...h, [r.id]: v }))}
        id={'hp-' + r.id}
      />
    </td>
  );
}

// who is in the form, in words, and its other tables
function whoCell({ state }: ReportsList, r: Report) {
  return (
    <td>
      {noPeople(r) ? 'Χωρίς άτομα' : pickText(r, state)}
      {r.vals?.length && hasVals(r) ? (
        <small>
          {noPeople(r) ? 'Μόνο ' : 'Και '}
          {r.vals.length === 1 ? '1 πίνακας τιμών' : r.vals.length + ' πίνακες τιμών'}
        </small>
      ) : (
        ''
      )}
      {r.more?.length ? (
        <small>
          {'Και ' +
            (r.more.length === 1 ? '1 πίνακας ακόμα: ' : r.more.length + ' πίνακες ακόμα: ') +
            r.more.map((t) => t.title || kindLbl(t.kind).toLowerCase()).join(', ')}
        </small>
      ) : (
        ''
      )}
    </td>
  );
}

// the buttons of a form
function rowActs({ state, go, setSigFor, setHist, openForm, copy, del }: ReportsList, r: Report) {
  return (
    <td className="rep-table__acts">
      <Button
        size="sm"
        onClick={() => go(r)}
        data-tip={
          needsAsk(r)
            ? 'Δείχνει πρώτα ποιοι μπαίνουν'
            : 'Βγαίνει τώρα, για ' + (r.day === 'tomorrow' ? 'αύριο' : 'σήμερα')
        }
      >
        {needsAsk(r) ? 'Βγάλε…' : 'Βγάλε'}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => go(r, true)}
        data-tip="Βγαίνει και ανοίγει η προεπισκόπηση εκτύπωσης"
      >
        {Icon.print}Τύπωσε
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => setSigFor(r)}
        data-tip={
          'Υπογραφές' +
          (r.sigs ? ' (δικές του)' : '') +
          ': ' +
          sigsText(r.sigs ?? sigsSaved(state.settings, 'reports')) +
          '. Αλλάζεις, προσθέτεις ή αλλάζεις σειρά πριν βγει, ή σέρνεις κεφαλίδα, τίτλο και υπογραφές αλλού («Θέσεις στο χαρτί…»).'
        }
      >
        Υπογραφές…
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => setHist(r)}
        data-tip="Πότε βγήκε και ποιοι μπήκαν· ξαναβγαίνει ίδιο αν χαθεί το χαρτί"
      >
        Ιστορικό
      </Button>
      <Button size="sm" variant="ghost" onClick={() => openForm(editForm(r.id))}>
        Άλλαξε
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => copy(r)}
        data-tip="Ίδιο έντυπο με άλλο όνομα, για να αλλάξεις κάτι"
      >
        Αντίγραφο
      </Button>
      <Button
        size="sm"
        variant="ghost"
        aria-label={'Διαγραφή ' + r.name}
        data-tip="Διαγραφή (με αναίρεση)"
        onClick={() => del(r)}
      >
        {Icon.x}
      </Button>
    </td>
  );
}

// the ready examples and «Δικό σου Excel»
function presetButtons({ openForm }: ReportsList) {
  return (
    <div className="rep-presets">
      {PRESETS.map((p) => (
        <button
          key={p.id}
          type="button"
          className="rep-preset"
          onClick={() => openForm(newForm({ start: 'build', preset: p.id }))}
        >
          <b>{p.name}</b>
          <small>{p.help}</small>
        </button>
      ))}
      <button
        type="button"
        className="rep-preset rep-preset--up"
        onClick={() => openForm(newForm({ start: 'upload' }))}
      >
        <b>Δικό σου Excel</b>
        <small>Ανέβασε ένα έντυπο που ήδη έχεις. Η εφαρμογή βρίσκει μόνη της τις στήλες.</small>
      </button>
    </div>
  );
}

function reportsTable(m: ReportsList) {
  return (
    <div className="ui-card">
      <table className="rep-table">
        <thead>
          <tr>
            <th>Έντυπο</th>
            <th>Ποιοι μπαίνουν</th>
            <th>Τελευταία φορά</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {m.reports.map((r) => (
            <tr key={r.id}>
              {nameCell(m, r)}
              {whoCell(m, r)}
              <td className="nw muted">{lastTxt(m.last[r.id], m.today)}</td>
              {rowActs(m, r)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The tab «Τα έντυπά μου»: the table of the forms and the examples, or only the examples when there is no form. */
export function readyTab(m: ReportsList) {
  return m.reports.length ? (
    <>
      {reportsTable(m)}
      <div className="ui-card rep-more-presets">
        <h3 className="rep-h">Νέο από έτοιμο υπόδειγμα</h3>
        <p className="note">
          Φτιάχνεται εδώ, με την κεφαλίδα και τις υπογραφές από τις Ρυθμίσεις· αλλάζεις ό,τι θέλεις πριν το
          αποθηκεύσεις.
        </p>
        {presetButtons(m)}
      </div>
    </>
  ) : (
    <div className="ui-card">
      <div className="rep-empty">
        <h2>Ξεκίνα από ένα υπόδειγμα</h2>
        <p className="muted">
          Φτιάχνεται εδώ, με την κεφαλίδα και τις υπογραφές από τις Ρυθμίσεις. Αλλάζεις ό,τι θέλεις πριν το
          αποθηκεύσεις.
        </p>
        {presetButtons(m)}
      </div>
    </div>
  );
}

// the cells of a template: its name, where it came from, the forms that use it, its buttons
function tplCells({ openForm, delTpl }: ReportsList, t: RepTpl, u: Report[]) {
  return (
    <>
      <td>
        <b>{t.name}</b>
      </td>
      <td>{t.built ? 'Φτιαγμένο εδώ' : 'Ανεβασμένο Excel'}</td>
      <td>{u.length ? u.map((r) => r.name).join(', ') : <span className="muted">κανένα</span>}</td>
      <td className="rep-table__acts">
        <Button size="sm" variant="outline" onClick={() => openForm(newForm({ start: 'tpl', tpl: t.id }))}>
          Νέο έντυπο από αυτό
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => window.api.repOpenTpl(t.file)}
          data-tip="Άλλαξε μορφή, λογότυπο, στήλες στο Excel. Οι αλλαγές ισχύουν από το επόμενο έντυπο."
        >
          Άνοιξέ το στο Excel
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={u.length > 0}
          aria-label={'Διαγραφή ' + t.name}
          data-tip={u.length ? 'Το χρησιμοποιούν έντυπα: σβήσε πρώτα εκείνα' : 'Διαγραφή (με αναίρεση)'}
          onClick={() => delTpl(t)}
        >
          {Icon.x}
        </Button>
      </td>
    </>
  );
}

/** The tab «Τα Excel που έφερα»: the table of the templates, or a note when there is none. */
export function tplsTab(m: ReportsList) {
  return m.tpls.length ? (
    <div className="ui-card">
      <table className="rep-table">
        <thead>
          <tr>
            <th>Πρότυπο</th>
            <th>Από πού</th>
            <th>Έντυπα</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {m.tpls.map((t) => (
            <tr key={t.id}>{tplCells(m, t, m.usedBy(t))}</tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <div className="ui-card empty">
      Δεν υπάρχουν πρότυπα ακόμα. Φτιάχνονται μόνα τους όταν ανεβάζεις Excel ή φτιάχνεις έντυπο εδώ.
    </div>
  );
}
