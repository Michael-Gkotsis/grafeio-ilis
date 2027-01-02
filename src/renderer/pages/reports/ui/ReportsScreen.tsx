// Έντυπα: the screen. The list in three tabs («Τα χαρτιά της μέρας», «Τα έντυπά μου», «Τα Excel που έφερα») and the
// dialogs of a form («Υπογραφές στο χαρτί…», «Θέσεις στο χαρτί…», «Ιστορικό», «Βγάλε…», the header of the next output,
// the question before a delete). When the route asks for a form (`repForm`), the form page shows in place of the list.
// Purpose: `ReportsScreen`.
// Does NOT: hold state or run anything (model/useReportsList.ts) or draw the tabs (ui/ListDay.tsx, ListMine.tsx,
//   ListExcel.tsx).
// Owner layer: renderer/pages/reports. Why: the list of the Έντυπα redesign (plan `designs/entypa-ux-2026-12-05`,
//   section 5): one main button on the head, the row of the day as a tab, the rare actions in «Περισσότερα ▾».
// Covering test: test/screens-main.test.ts, test/reports-list.test.ts, test/rep-page.test.ts, test/status-fix.test.ts.
import { lazy, Suspense } from 'react';
import { useShownUnit } from '../../../shared/model';
import { TODAY } from '../../../../shared/docHead';
import type { Layout } from '../../../../shared/layout';
import { newForm, noForm } from '../../../../shared/repPage';
import { repDate, sigsNone, type Report } from '../../../../shared/reports';
import { sigsSaved, type Sig } from '../../../../shared/sigs';
import { DayFormsDialog } from '../../../features/day-forms';
import { LayoutDialog, type LayExtra } from '../../../features/layout-edit';
import { SigsDialog } from '../../../features/sigs-edit';
import { Button, PageHeader, Tabs } from '../../../shared/ui';
import { broughtTpls, type ListTab } from '../model/listView';
import { useReportsList, type ReportsList } from '../model/useReportsList';
import { HistDialog } from './HistDialog';
import { DayTab } from './ListDay';
import { delDialog, headDialog, staleDialog } from './ListDialogs';
import { ExcelTab } from './ListExcel';
import { MineTab } from './ListMine';
import { ReportPage } from './ReportPage';
import { layHead } from './RepHeadRow';
import { RunDialog } from './RunDialog';
import { formRows } from '../../../../core/reports/recResolve';

const AnaToFormDialog = lazy(() =>
  import('../../../features/ana-to-form').then((x) => ({ default: x.AnaToFormDialog })),
);

// the title of the screen and its one main button: «+ Νέο έντυπο», or «Φέρε ένα Excel που έχω…» on the tab of the files
function header({ openForm, tab }: ReportsList, unitOf: string) {
  return (
    <PageHeader title="Έντυπα" sub={'Τα χαρτιά ' + unitOf + '. Τα στήνεις μία φορά και μετά βγαίνουν με ένα πάτημα.'}>
      <div className="page-head__acts">
        {tab === 'tpls' ? (
          <Button
            onClick={() => openForm(newForm({ start: 'upload' }))}
            data-tip="Ένα Excel που ήδη έχεις (.xlsx) γίνεται πρότυπο: κρατά τη μορφή του"
          >
            Φέρε ένα Excel που έχω…
          </Button>
        ) : (
          <Button onClick={() => openForm(newForm())}>+ Νέο έντυπο</Button>
        )}
      </div>
    </PageHeader>
  );
}

// «Υπογραφές στο χαρτί…» of a form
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
          ids: formRows(state, layFor.r, d).map((x) => x.id),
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

/** The «Έντυπα» screen: the list in three tabs, or the form page when the route asks for one. */
export function ReportsScreen() {
  const m = useReportsList();
  const unit = useShownUnit();
  const { form, openForm, fromWizard, dayForms, setDayForms, tab, nav, shown, tpls, sigFor, layFor } = m;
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
      {header(m, unit.of)}
      <Tabs<ListTab>
        value={tab}
        onChange={(v) => nav.set({ repTab: v === 'day' ? undefined : v })}
        items={[
          { value: 'day', label: 'Τα χαρτιά της μέρας' },
          { value: 'ready', label: 'Τα έντυπά μου (' + shown.length + ')' },
          { value: 'tpls', label: 'Τα Excel που έφερα (' + broughtTpls(tpls).length + ')' },
        ]}
      />
      {tab === 'day' && <DayTab m={m} />}
      {tab === 'ready' && <MineTab m={m} />}
      {tab === 'tpls' && <ExcelTab m={m} />}
      {dayForms && <DayFormsDialog onClose={() => setDayForms(false)} />}
      {sigFor && sigsDialog(m, sigFor)}
      {layFor && layoutDialog(m, layFor)}
      {headDialog(m)}
      {delDialog(m)}
      {staleDialog(m)}
      {runDialogs(m)}
      {nav.params.anaToForm && (
        <Suspense fallback={null}>
          {/* a table of «Αναλύσεις» sent here while another office was shown: this page runs on the own store */}
          <AnaToFormDialog {...nav.params.anaToForm} onClose={() => nav.set({ anaToForm: undefined })} />
        </Suspense>
      )}
    </div>
  );
}
