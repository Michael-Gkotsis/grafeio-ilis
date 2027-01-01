// Έντυπα: the state and the actions of the list (the saved forms, the templates, «Βγάλε», the dialogs that are open).
// Purpose: `useReportsList`, `ReportsList`, `AskRun`, `DelAsk`.
// Does NOT: draw anything (ui/ReportsScreen.tsx and its parts) or make a file (model/useRunReport.tsx).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts with the same logic; the hooks are called
//   in the same order.
// Covering test: test/screens-main.test.ts, test/reports-flow.test.ts.
import { useCallback, useEffect, useState } from 'react';
import type { AppState } from '../../../../shared/domain';
import { hkOwnDropPatch } from '../../../../core/hkai/hkOwnForm';
import { dropSigMoves, type Layout } from '../../../../shared/layout';
import { FORM_PARAM, editForm, formOpen, type FormOpen } from '../../../../shared/repPage';
import { repDate, type RepTpl, type Report } from '../../../../shared/reports';
import { sigsSaved, type Sig } from '../../../../shared/sigs';
import type { LayExtra } from '../../../features/layout-edit';
import { useNav, useStore, type Nav, type RouteParams, type StoreValue } from '../../../shared/model';
import { useToast, type Toast } from '../../../shared/ui';
import { tabOf, type ListTab } from './listView';
import { formShown } from './repShown';
import { resetStale } from './staleOwn';
import { needsAsk, repsOf, tplsOf, uid } from './text';
import { useRunReport, type RunReport } from './useRunReport';
import { formRows } from '../../../../core/reports/recResolve';

type Ids = (number | string)[];

/** What «Βγάλε…» asks before a form comes out: the form, print or not, the header of this time, the draw to keep. */
export interface AskRun {
  r: Report;
  print: boolean;
  hid?: string;
  init?: { ids: Ids; d: string };
}

/** The question before a delete: a saved form, or a file of the tab «Τα Excel που έφερα». */
export type DelAsk = { r: Report } | { t: RepTpl };

type SaveFn = (settings: { reports?: Report[]; reportTpls?: RepTpl[]; hkaiOwn?: string }, text: string) => Promise<AppState | null>;

interface ListBase {
  store: StoreValue;
  toast: Toast;
  reports: Report[];
  tpls: RepTpl[];
  save: SaveFn;
  openForm: (p: RouteParams) => void;
}

// the actions that only save: delete, copy, delete a template, places on the paper, signatures as the settings
function listSaves({ store, toast, reports, tpls, save, openForm }: ListBase) {
  const { undoMark } = store;
  const del = async (r: Report) => {
    const patch = { reports: reports.filter((x) => x.id !== r.id), ...hkOwnDropPatch(store.state.settings, r.id) };
    if (await save(patch, 'Διαγραφή εντύπου «' + r.name + '»'))
      toast({ text: 'Σβήστηκε το έντυπο «' + r.name + '».', actions: [undoMark()] });
  };
  const copy = async (r: Report) => {
    const c = { ...r, id: uid(), name: r.name + ' (αντίγραφο)' };
    if (await save({ reports: [...reports, c] }, 'Αντίγραφο εντύπου «' + r.name + '»')) openForm(editForm(c.id));
  };
  const delTpl = async (t: RepTpl) => {
    if (await save({ reportTpls: tpls.filter((x) => x.id !== t.id) }, 'Διαγραφή προτύπου «' + t.name + '»'))
      toast({ text: 'Σβήστηκε το πρότυπο «' + t.name + '».', actions: [undoMark()] });
  };
  // places on the paper: for every sheet of the form (the template is one)
  const layoutSave = async (r: Report, l: Layout | undefined, x?: LayExtra) => {
    const { layout: _, hdId: _h, images: _i, ...rest } = r;
    const next: Report = {
      ...rest,
      ...(l?.main ? { layout: l.main } : {}),
      ...(x?.hdId ? { hdId: x.hdId } : {}),
      ...(x?.images?.length ? { images: x.images } : {}),
    };
    if (await save({ reports: reports.map((x) => (x.id === r.id ? next : x)) }, 'Θέσεις στο χαρτί: «' + r.name + '»'))
      toast({ text: 'Αποθηκεύτηκαν οι θέσεις του «' + r.name + '».' });
  };
  const sigsReset = async (r: Report) => {
    const { sigs: _, ...rest } = r;
    if (await save({ reports: reports.map((x) => (x.id === r.id ? rest : x)) }, 'Υπογραφές εντύπου «' + r.name + '»'))
      toast({ text: 'Το «' + r.name + '» παίρνει ξανά τις υπογραφές των Ρυθμίσεων.' });
  };
  // «Βάλε σε όλα τα τωρινά (N)»: ONE saved change for all the forms, so one «Αναίρεση» brings them all back
  const staleReset = async (list: Report[]) => {
    const ids = new Set(list.map((x) => x.id));
    if (await save({ reports: resetStale(reports, ids) }, 'Υπογραφές και επικεφαλίδα ' + list.length + ' εντύπων'))
      toast({
        text:
          list.length + (list.length === 1 ? ' έντυπο παίρνει' : ' έντυπα παίρνουν') + ' ξανά τα τωρινά των Ρυθμίσεων.',
        actions: [undoMark()],
      });
  };
  return { del, copy, delTpl, layoutSave, sigsReset, staleReset };
}

interface RunBase extends ListBase {
  nav: Nav;
  runReport: RunReport;
  loadLast: () => void;
}

// «Βγάλε» from the list, from the form page and from «Υπογραφές στο χαρτί…», with the dialogs they open
function useListRuns({ store, nav, reports, save, runReport, loadLast }: RunBase) {
  const { state, today } = store;
  const [ask, setAsk] = useState<AskRun | null>(null);
  // «Επικεφαλίδα:» only for the next time each form comes out
  const [hids, setHids] = useState<Record<string, string | undefined>>({});
  const [hist, setHist] = useState<Report | null>(null);
  const [sigFor, setSigFor] = useState<Report | null>(null);
  const [layFor, setLayFor] = useState<{ r: Report; sigs: Sig[] } | null>(null);
  const go = async (r: Report, print = r.out === 'print', s = state, hid0?: string) => {
    const hid = hid0 ?? hids[r.id];
    setHids((h) => (h[r.id] ? { ...h, [r.id]: undefined } : h));
    if (needsAsk(r)) {
      setAsk({ r, print, hid });
      return;
    }
    const d = repDate(r, today);
    const ids = formRows(s, r, d).map((x) => x.id);
    if (await runReport(s, r, ids, d, print, false, false, hid)) loadLast();
  };
  // «Αποθήκευση και Βγάλε»: the people the form page showed come out (with the changes made with ✕), not a new draw.
  // When the form asks the day, «Βγάλε…» opens for the day, with the same draw.
  const fromWizard = async (r: Report, s: AppState, ids: Ids, d: string, hid?: string) => {
    const print = r.out === 'print';
    if (r.day === 'ask') {
      setAsk({ r, print, hid, init: r.pick.mode === 'random' ? { ids, d } : undefined });
      return;
    }
    if (await runReport(s, r, ids, d, print, false, false, hid)) loadLast();
  };
  // from the search (Ctrl+K): «Βγάλε: …»
  useEffect(() => {
    const id = nav.params.repRun;
    if (!id) return;
    nav.set({ repRun: undefined });
    const r = reports.find((x) => x.id === id);
    if (r) go(r);
    // only a new `repRun` starts it
  }, [nav.params.repRun]);
  // «Υπογραφές στο χαρτί…»: others for this time, or (`keep`) for this form from now on
  const sigsGo = async (r0: Report, sigs: Sig[], keep: boolean, print: boolean, hid?: string) => {
    let s = state;
    let r = reports.find((x) => x.id === r0.id) || r0; // with what changed in between (e.g. places on the paper)
    if (keep) {
      // another number of signatures: the places the user dragged for the signatures do not fit any more
      if (r.layout && sigs.length !== (r.sigs ?? sigsSaved(state.settings, 'reports')).length) {
        const { layout: _, ...rest } = r;
        const l = dropSigMoves({ main: r.layout })?.main;
        r = l ? { ...rest, layout: l } : rest;
      }
      const next = await save(
        { reports: reports.map((x) => (x.id === r.id ? { ...r, sigs } : x)) },
        'Υπογραφές εντύπου «' + r.name + '»',
      );
      if (!next) return;
      s = next;
    }
    go({ ...r, sigs }, print, s, hid);
  };
  return { ask, setAsk, hids, setHids, hist, setHist, sigFor, setSigFor, layFor, setLayFor, go, fromWizard, sigsGo };
}

/** Everything the list screen draws from and calls. */
export type ReportsList = ReturnType<typeof useReportsList>;

/** The state and the actions of the «Έντυπα» list. `form` = the form page the route asks for, when it does. */
export function useReportsList() {
  const store = useStore();
  const { state, today, tomorrow, run } = store;
  const nav = useNav();
  const toast = useToast();
  const runReport = useRunReport();
  const tab: ListTab = tabOf(nav.params.repTab);
  const reports = repsOf(state);
  const tpls = tplsOf(state);
  // the list shows only the forms of open functions; `reports` stays whole, so a save keeps the hidden ones
  const shown = reports.filter((r) => formShown(state.settings, r));
  const [last, setLast] = useState<Record<string, string>>({});
  const loadLast = useCallback(() => {
    window.api.repLast().then(setLast, () => {});
  }, []);
  useEffect(loadLast, [loadLast]);
  const [dayForms, setDayForms] = useState(false);
  // the form page (new form / change a form) is a route of the screen: param `repForm` (core/reports/formPage.ts)
  const form: FormOpen | null = formOpen(nav.params, reports);
  // a form that opens goes back to «Τα έντυπά μου» when it closes: the new or changed form is in that tab
  const openForm = (p: RouteParams) => nav.set(p[FORM_PARAM] ? { ...p, repTab: 'ready' } : p);
  // «Επικεφαλίδα την επόμενη φορά» of a row, and the question before a delete
  const [headFor, setHeadFor] = useState<Report | null>(null);
  const [delAsk, setDelAsk] = useState<DelAsk | null>(null);
  const [staleAsk, setStaleAsk] = useState<Report[] | null>(null);
  const save: SaveFn = (settings, text) => run({ t: 'setSettings', settings, text }, false);
  const base: ListBase = { store, toast, reports, tpls, save, openForm };
  const runs = useListRuns({ ...base, nav, runReport, loadLast });
  const usedBy = (t: RepTpl) => reports.filter((r) => r.tpl === t.id);
  return {
    state,
    today,
    tomorrow,
    nav,
    tab,
    reports,
    shown,
    tpls,
    last,
    loadLast,
    dayForms,
    setDayForms,
    form,
    openForm,
    headFor,
    setHeadFor,
    delAsk,
    setDelAsk,
    staleAsk,
    setStaleAsk,
    usedBy,
    ...runs,
    ...listSaves(base),
  };
}
