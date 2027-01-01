// Έντυπα › form page: every piece of state of the page (the form being made, its template, the step, what is open).
// Purpose: `usePageState`, `PageState`, `PageProps`, `Signers`, `FoldState`.
// Does NOT: change anything by itself (model/pageTpl.ts, pageSave.ts hold the actions; model/useReportPage.ts puts
//   them together).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts (`ReportPage`) with the same start values.
// Covering test: test/rep-page.test.ts.
import type { Settings } from '../../../../core/model/settings';
import { pickForKind } from '../../../../shared/reports';
import { useRef, useState } from 'react';
import type { TplInspect } from '../../../../shared/api';
import type { AppState } from '../../../../shared/domain';
import { getSample, type FormArg } from '../../../../shared/repPage';
import type { BuildOpts, RepTpl, Report } from '../../../../shared/reports';
import { FOLLOW_DEFAULT } from '../../../../shared/docHead';
import { sigsClean, sigsSaved } from '../../../../shared/sigs';
import type { StoreValue } from '../../../shared/model';
import type { Toast } from '../../../shared/ui';
import { blankReport, type Mode } from './draft';
import { firstKind, fitStatus } from './repShown';
import { LAST, STEP } from './flow';

/** The two names the app writes under a form it makes. */
export interface Signers {
  sergeant: string;
  commander: string;
}

/** Which folding cards are open, and the way to open or close one. */
export interface FoldState {
  open: Record<string, boolean>;
  toggle: (id: string) => void;
}

/** Props of the form page. */
export interface PageProps {
  /** The form to change; nothing = a new form. */
  r?: Report;
  /** How a new form starts: with a file of the user, with a ready example (`preset`), or from the template `tpl`. */
  start?: FormArg['start'];
  preset?: string;
  tpl?: string;
  onClose: () => void;
  /** «Αποθήκευση και Βγάλε»: the saved form, the new state, the people and the day on view, the header of this time. */
  onRun: (r: Report, s: AppState, ids: (number | string)[], d: string, hid?: string) => void;
}

/**
 * A new form starts with `hdId` = `FOLLOW_DEFAULT` (it follows the ★ header of «Έντυπα», also when the ★ changes later) and no
 * copy of the signatures. The old code copied the ★ id into the form, which froze it (P-214, sim Report 3). A missing `hdId`
 * would mean «Όπως σήμερα», not the ★.
 * @see test/reports-stale-own.test.ts
 */
export function firstReport(initial?: Report, st: Pick<Settings, 'hide'> = {}): Report {
  if (initial) return { ...initial };
  const r: Report = { ...blankReport(), hdId: FOLLOW_DEFAULT };
  const kind = firstKind(st); // the first open one («Στρατιώτες» unless that function is closed)
  return kind === r.kind ? r : fitStatus(st, { ...r, kind, ...pickForKind(r.kind, r.pick, r.sort, kind) });
}

/** A file the user brought that has the name of a saved Excel: the new file and the old one. */
export interface SameFile {
  up: { tpl: RepTpl; insp: TplInspect };
  old: RepTpl;
}

/** The state of the form page. A value and its setter have the names the old `ReportPage` used. */
export function usePageState(state: AppState, { r: initial, start }: PageProps) {
  // a saved form opens on «Έλεγχος» (the form in words); a new one on «Αρχή». `top` = the last step the user reached
  const [step, setStepS] = useState<number>(initial ? LAST : STEP.start);
  const [top, setTop] = useState<number>(initial ? LAST : STEP.start);
  // `fresh` = the user picked a start: the steps after `i` are not reached with this start
  const setStep = (i: number, fresh = false) => {
    setStepS(i);
    setTop((t) => (fresh ? i : Math.max(t, i)));
  };
  const [r, setR] = useState<Report>(() => firstReport(initial, state.settings));
  const upd = (x: Partial<Report>) => setR((o) => ({ ...o, ...x }));
  const [mode, setMode] = useState<Mode | null>(null);
  const [tpl, setTpl] = useState<RepTpl | null>(null);
  const [build, setBuild] = useState<BuildOpts | null>(null);
  const [insp, setInsp] = useState<TplInspect | null>(null);
  const [note, setNote] = useState('');
  // '#head', or the key of an item (CELLS) that waits for a click on a cell
  const [picking, setPicking] = useState<string | null>(null);
  const [view, setView] = useState<'filled' | 'tpl'>('filled');
  const [signers, setSigners] = useState<Signers>(state.settings.signers || { sergeant: '', commander: '' });
  const [busy, setBusy] = useState(false);
  // «Θέσεις στο χαρτί…» inside the page; layN: the number of signatures the dragged places are for
  const [lay, setLay] = useState(false);
  const sigN = (x?: Report) => (x?.sigs ? sigsClean(x.sigs) : sigsSaved(state.settings, 'reports')).length;
  const layN = useRef(initial ? sigN(initial) : 0);
  const [ti, setTi] = useState(0); // the table on view in steps 3 and 4 (0: the first, 1…: r.more)
  const [vi, setVi] = useState(-1); // step 3: the value table that is open (-1: none, the people tables show)
  // step 3: which folding cards are open (only while the page is open)
  const [folds, setFolds] = useState<Record<string, boolean>>({});
  // uploaded file: the headings of the tables 2, 3…
  const [subInsp, setSubInsp] = useState<Record<string, TplInspect>>({});
  // the route has finished its start (an existing form, an example, a template, an Excel): the baseline of «unsaved
  // changes» is taken then, so what the start put in does not count as a change of the user
  const [ready, setReady] = useState(!initial && !start);
  const [base, setBase] = useState<string | null>(null);
  // the sample and the page of the picture (the session remembers the sample per form; it is not in the form)
  const [sample, setSampleS] = useState(() => getSample(r.id));
  const [page, setPage] = useState(1);
  // a ready example: everything is ready, so the page opens on «Έλεγχος»
  const [quick, setQuick] = useState(false);
  const [pvG, setPvG] = useState('');
  const [runHead, setRunHead] = useState<string | undefined>(); // «Επικεφαλίδα:» only for this run
  const [leaving, setLeaving] = useState(false);
  // the name the last start gave the form (an example, a file): another start replaces it, a name of the user stays
  const startName = useRef('');
  const [headAsk, setHeadAsk] = useState(false); // «Επικεφαλίδα αυτή τη φορά…» is open
  const [big, setBig] = useState(false); // «Μεγάλωσε το χαρτί» is open
  // a file just brought has the name of a saved Excel (P-188): the question «Αντικατάσταση» / «Ξεχωριστό αρχείο» is open
  const [same, setSame] = useState<SameFile | null>(null);
  // the saved Excel that the file brought replaces: it leaves the list when the form is saved (and no other form uses it)
  const replaces = useRef<string | null>(null);
  // the paper pane on «Ποιοι μπαίνουν»: the paper, or the list of the people of the open table
  const [pvTab, setPvTab] = useState<'paper' | 'who'>('paper');
  const form = { r, setR, upd, mode, setMode, tpl, setTpl, build, setBuild, insp, setInsp, subInsp, setSubInsp };
  const flow = { step, setStep, top, note, setNote, picking, setPicking, view, setView, busy, setBusy, quick, setQuick };
  const sigs = { signers, setSigners, lay, setLay, sigN, layN, runHead, setRunHead };
  const tabs = { ti, setTi, vi, setVi, folds, setFolds };
  const pv = { sample, setSampleS, page, setPage, pvG, setPvG, pvTab, setPvTab };
  return { ...form, ...flow, ...sigs, ...tabs, ...pv, ready, setReady, base, setBase, leaving, setLeaving, startName, headAsk, setHeadAsk, big, setBig, same, setSame, replaces };
}

/** Everything `usePageState` gives. */
export type PageState = ReturnType<typeof usePageState>;

/** The state of the page of this render, with the store, the toast and the props the actions need. */
export interface PageCtx extends PageState {
  state: AppState;
  today: string;
  run: StoreValue['run'];
  toast: Toast;
  tpls: RepTpl[];
  props: PageProps;
}
