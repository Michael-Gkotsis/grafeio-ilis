// Έντυπα: the screen. The list of the saved forms (two tabs), the row «Της μέρας», and the dialogs of a form
// («Υπογραφές…», «Θέσεις στο χαρτί…», «Ιστορικό», the question before a form comes out). When the route asks for a
// form (`repForm`), the form page shows in place of the list.
// Purpose: `ReportsScreen`.
// Does NOT: hold state or run anything (model/useReportsList.ts) or draw the tabs (ui/ReportsTable.tsx).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup.
// Covering test: test/screens-main.test.ts, test/rep-page.test.ts, test/status-fix.test.ts.
import { TODAY } from '../../../../shared/docHead';
import type { Layout } from '../../../../shared/layout';
import { newForm, noForm } from '../../../../shared/repPage';
import { repDate, rowsOf, sigsNone, type Report } from '../../../../shared/reports';
import { sigsSaved, type Sig } from '../../../../shared/sigs';
import { HK } from '../../../../shared/unit';
import { DayFormsDialog } from '../../../features/day-forms';
import { LayoutDialog, type LayExtra } from '../../../features/layout-edit';
import { SigsDialog } from '../../../features/sigs-edit';
import { Button, Icon, PageHeader, Tabs } from '../../../shared/ui';
import { useReportsList, type ReportsList } from '../model/useReportsList';
import { HistDialog } from './HistDialog';
import { ReportPage } from './ReportPage';
import { readyTab, tplsTab } from './ReportsTable';
import { layHead } from './RepHeadRow';
import { RunDialog } from './RunDialog';

// the title of the screen with «Φέρε ένα Excel που έχω…» and «+ Νέο έντυπο»
function header({ openForm }: ReportsList) {
  return (
    <PageHeader
      title="Έντυπα"
      sub="Δικά σου έντυπα Excel που γεμίζουν με στοιχεία της εφαρμογής. Το στήνεις μία φορά και μετά βγαίνει με ένα κλικ."
    >
      <div className="page-head__acts">
        <Button
          variant="outline"
          onClick={() => openForm(newForm({ start: 'upload' }))}
          data-tip="Ένα Excel που ήδη έχεις (.xlsx) γίνεται πρότυπο: κρατά τη μορφή του"
        >
          Φέρε ένα Excel που έχω…
        </Button>
        <Button onClick={() => openForm(newForm())}>+ Νέο έντυπο</Button>
      </div>
    </PageHeader>
  );
}

// «Της μέρας»: the forms of the day come out from their own screens
function dayRow({ nav, today, tomorrow, setDayForms }: ReportsList) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, the same markup and keys as before the move
    <div className="dayrow" role="group" aria-label="Έντυπα της μέρας">
      <span className="dayrow__lbl">Της μέρας (βγαίνουν από την οθόνη τους):</span>
      <Button size="sm" variant="outline" onClick={() => nav.go('guard', { guardDate: tomorrow })}>
        ΦΡΟΥΡΑ αύριο
      </Button>
      <Button size="sm" variant="outline" onClick={() => nav.go('hkai', { hkaiDate: today })}>
        {HK()}
        {' σήμερα'}
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => nav.go('hd', { hdDate: undefined })}
        data-tip="Η Ημερήσια Διαταγή της επόμενης μέρας, με Word και εκτύπωση"
      >
        Ημερήσια Διαταγή αύριο
      </Button>
      <Button size="sm" variant="outline" onClick={() => nav.go('outs', { outDate: today })}>
        Εξοδούχοι
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => setDayForms(true)}
        data-tip={`Αυριανή ΦΡΟΥΡΑ, σημερινή ${HK()} και Εξοδούχοι: ένας έλεγχος για όλα`}
      >
        {Icon.print}Έντυπα ημέρας
      </Button>
    </div>
  );
}

// «Υπογραφές…» of a form
function sigsDialog(m: ReportsList, sigFor: Report) {
  const { hids, tpls, state, setSigFor, sigsGo, setLayFor, sigsReset } = m;
  return (
    <SigsDialog
      title={sigFor.name}
      form="reports"
      own={sigFor.hdId}
      headId={hids[sigFor.id]}
      initial={sigsNone(sigFor, tpls).sigs ?? sigsSaved(state.settings, 'reports')}
      keepText="Να μείνουν για αυτό το έντυπο"
      onceText="Αλλιώς ισχύουν μόνο αυτή τη φορά."
      onClose={() => setSigFor(null)}
      onGo={(sigs, keep, print, hid) => sigsGo(sigFor, sigs, keep, print, hid)}
      onLayout={(sigs) => setLayFor({ r: sigFor, sigs })}
      reset={sigFor.sigs ? { text: 'Όπως οι Ρυθμίσεις', onClick: () => sigsReset(sigFor) } : undefined}
    />
  );
}

// «Θέσεις στο χαρτί…» of a form: for every sheet of the form (the template is one)
function layoutDialog(m: ReportsList, layFor: { r: Report; sigs: Sig[] }) {
  const { state, today, tpls, setLayFor, layoutSave } = m;
  return (
    <LayoutDialog
      title={layFor.r.name}
      sigs={layFor.sigs}
      initial={layFor.r.layout ? { main: layFor.r.layout } : undefined}
      onClose={() => setLayFor(null)}
      onSave={(l: Layout | undefined, x?: LayExtra) => layoutSave(layFor.r, l, x)}
      {...layHead(layFor.r, state.settings)}
      req={(l: Layout, x?: LayExtra) => {
        const d = repDate(layFor.r, today);
        return {
          report: { ...layFor.r, sigs: layFor.sigs, layout: l.main, hdId: x?.hdId, images: x?.images },
          headId: x?.hdId ?? TODAY,
          file: tpls.find((t) => t.id === layFor.r.tpl)?.file || '',
          ids: rowsOf(state, layFor.r, d).map((x) => x.id),
          date: d,
        };
      }}
    />
  );
}

// «Ιστορικό» and the question before a form comes out
function runDialogs({ hist, setHist, loadLast, ask, setAsk }: ReportsList) {
  return (
    <>
      {hist && (
        <HistDialog
          r={hist}
          onClose={() => {
            setHist(null);
            loadLast();
          }}
        />
      )}
      {ask && (
        <RunDialog
          r={ask.r}
          print={ask.print}
          hid={ask.hid}
          init={ask.init}
          onClose={() => setAsk(null)}
          onDone={() => {
            setAsk(null);
            loadLast();
          }}
        />
      )}
    </>
  );
}

/** The «Έντυπα» screen: the list, or the form page when the route asks for one. */
export function ReportsScreen() {
  const m = useReportsList();
  const { form, openForm, fromWizard, dayForms, setDayForms, tab, nav, reports, tpls, sigFor, layFor } = m;
  if (form)
    return (
      <ReportPage
        key={form.key}
        r={form.r}
        start={form.arg.start}
        preset={form.arg.preset}
        tpl={form.arg.tpl}
        onClose={() => openForm(noForm())}
        onRun={fromWizard}
      />
    );
  return (
    <div>
      {header(m)}
      {dayRow(m)}
      {dayForms && <DayFormsDialog onClose={() => setDayForms(false)} />}
      <Tabs
        value={tab}
        onChange={(v) => nav.set({ repTab: v === 'ready' ? undefined : v })}
        items={[
          { value: 'ready', label: 'Τα έντυπά μου (' + reports.length + ')' },
          { value: 'tpls', label: 'Τα Excel που έφερα (' + tpls.length + ')' },
        ]}
      />
      {tab === 'ready' && readyTab(m)}
      {tab === 'tpls' && tplsTab(m)}
      {sigFor && sigsDialog(m, sigFor)}
      {layFor && layoutDialog(m, layFor)}
      {runDialogs(m)}
    </div>
  );
}
