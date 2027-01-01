// Έντυπα › form page (new form / change a form): the model of the page. It puts together the state
// (model/pageState.ts), the actions (pageTpl.ts, pageSave.ts), who is in the form (usePick.ts) and the picture
// (usePreview.ts), and asks before unsaved changes are lost.
// Purpose: `useReportPage`, `ReportPageModel`.
// Does NOT: draw anything (ui/ReportPage.tsx and the steps).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts (`ReportPage`) with the same logic; the
//   effects run in the same order as before.
// Covering test: test/rep-page.test.ts, test/reports-flow.test.ts.
import { useEffect, useMemo } from 'react';
import type { RepSource } from '../../../../shared/api';
import { MAIN, bandsOf } from '../../../../shared/repBands';
import { clampPage, formSnap, isFormDirty, sampleLabel, setSample, shownPages } from '../../../../shared/repPage';
import {
  PRESETS,
  blankBuild,
  groupsOf,
  pickText,
  repDate,
  splitFits,
  splitKeyOf,
  subPick,
  type BuildOpts,
  type RepKind,
  type RepTpl,
  type Report,
} from '../../../../shared/reports';
import { newValueTable, valsUsed, type ValueTable } from '../../../../shared/values';
import { fitRow } from './repShown';
import { usePending } from '../../../shared/lib/pending';
import { useManyOffices, useStore } from '../../../shared/model';
import { useEscape, useToast } from '../../../shared/ui';
import { STEP, stepNames, type FlowFacts } from './flow';
import { dropValueTable, formName, missingText, onlyValues, saveForm } from './pageSave';
import { usePageState, type PageProps } from './pageState';
import { inspectSub, inspectTpl } from './pageInspect';
import { nameFor, openExcel, pickCell, setKind, startBuild, takeTpl, uploadTpl, answerSame, type BuildPre, type PageCtx } from './pageTpl';
import { lineShown, openKind, openTab, tabName, tableActions } from './pageTables';
import { tableWord } from './anaWords';
import { repsOf, tplsOf, uid } from './text';
import { useOpenPick, type OpenPickIn } from './openPick';
import { recOf, useRecNames, useThingCounts } from './recPage';
import { rowNames } from './recOffices';
import { officeRowsOf, useOfficeRows, type OfficeAnswer } from './useOfficeRows';
import { useKindCounts } from './stepPick';
import { useColsView } from './useColsView';
import { usePick } from './usePick';
import { mapSay, useMapAsks } from './mapRows';
import { usePreview } from './usePreview';
import { formMoreRows } from '../../../../core/reports/recResolve';

// The start the route asks for, once: an existing form (its template is read), a file of the user, a ready example,
// or a saved template. `ready` is set when it has finished.
function useStart(c: PageCtx) {
  useEffect(() => {
    const { r: initial, start, preset, tpl: tplId } = c.props;
    const done = () => c.setReady(true);
    if (initial) {
      const t = c.tpls.find((x) => x.id === initial.tpl);
      if (t) takeTpl(c, t, initial.kind, true).finally(done);
      else {
        c.setStep(STEP.start, true);
        done();
      }
    } else if (start === 'upload') uploadTpl(c).finally(done);
    else if (start === 'build') {
      const p = PRESETS.find((x) => x.id === preset);
      startBuild(c, p ? p.opts : blankBuild(), p ? p.name : '', !!p, false, p);
      done();
    } else if (start === 'tpl') {
      const t = c.tpls.find((x) => x.id === tplId);
      if (t) {
        c.upd({ name: nameFor(c, t.name) });
        takeTpl(c, t, c.r.kind, false)
          .then(() => c.setStep(STEP.kind, true))
          .finally(done);
      } else done();
    }
    // only when the page opens
  }, []);
}

// Layout of the tables (phase 3): the first table, the tables 2, 3… and the value tables as boxes in bands. The tables
// of an uploaded file do not move (they have the places of their file).
function useBandItems({ build, r }: PageCtx) {
  return useMemo(
    () => [
      { id: MAIN, name: '1 · ' + (build?.t1?.trim() ? build.t1.trim().slice(0, 24) : tableWord(r.kind, r.ana, r.rec)) },
      ...(build?.more || []).map((t, i) => ({
        id: t.id,
        name:
          i + 2 + ' · ' + (t.title?.trim().slice(0, 24) || tableWord(t.kind, r.more?.find((x) => x.id === t.id)?.ana, r.more?.find((x) => x.id === t.id)?.rec)),
      })),
      ...valsUsed(r.vals).map((v) => ({
        id: v.id,
        name: 'Αριθμοί · ' + (v.title?.trim().slice(0, 24) || v.rows[0]?.label?.slice(0, 24) || 'πίνακας'),
      })),
    ],
    [build, r.kind, r.vals],
  );
}

// Who is in the form on the day `d`, what each table takes, and the picture of the form.
function usePageData(c: PageCtx, d: string, offices: (OfficeAnswer | undefined)[]) {
  const { state, r, mode, build, tpl, step, view, picking, sample, page, pvG } = c;
  const p = usePick(r, d);
  const ids = useMemo(() => p.rows.map((x) => x.id), [p.rows]);
  // who and how many rows each table gives (1 = the form, 2… = r.more): for step 3 («Ποιοι: …»), the tabs and the
  // «ματιά» of step 4
  const tinfo = useMemo(() => {
    const mr = formMoreRows(state, r, d);
    // why: the rows of a table of many offices come from main
    const cnt = (rec: Report['rec'], i: number, own: number) => {
      const rows = officeRowsOf(rec, offices[i]);
      return rows === undefined ? own : rows?.length;
    };
    return [
      { txt: pickText(r, state), cnt: cnt(r.rec, 0, p.rows.length) },
      ...(r.more || []).map((t, i) => ({
        txt: pickText({ kind: t.kind, pick: subPick(t.pick), src: t.src, ana: t.ana, hk: t.hk, rec: t.rec }, state),
        cnt: cnt(t.rec, i + 1, mr[i].length),
      })),
    ];
  }, [state, r.kind, r.pick, r.src, r.ana, r.hk, r.rec, r.more, d, p.rows.length, offices]);
  const raw = step === STEP.cols && mode === 'upload' && (view === 'tpl' || !!picking);
  const src: RepSource | null =
    mode === 'build' && build ? { build } : mode === 'upload' && tpl ? { file: tpl.file } : null;
  // split by room / platoon / Σ.Ι.: the picture shows the group the user picks
  const groups = useMemo(
    () => (splitFits(state, r.kind, splitKeyOf(r)) ? groupsOf(state, r.kind, p.rows, splitKeyOf(r)) : []),
    [state, r.kind, r.split, r.splitBy, p.rows],
  );
  const g = groups.find((x) => x.key === pvG) || groups[0];
  const pvIds = useMemo(() => (g ? g.rows.map((x) => x.id) : ids), [g, ids]);
  const prev = usePreview(src, r, pvIds, d, raw, raw ? undefined : sample);
  const pages = prev.pv ? shownPages(prev.pv.pages) : 1;
  return { p, ids, tinfo, raw, src, groups, g, pvIds, prev, pages, pg: clampPage(page, pages) };
}

// the actions of the page, bound to the state of this render
function pageActions(c: PageCtx, ids: (number | string)[], d: string) {
  const vals: ValueTable[] = c.r.vals || [];
  const setVals = (v: ValueTable[]) => c.upd({ vals: v.length ? v : undefined });
  return {
    setVals,
    addVal: () => {
      const t = newValueTable(uid());
      const st = c.state.settings;
      setVals([...vals, { ...t, rows: t.rows.map((x) => fitRow(st, x)) }]);
      c.setVi(vals.length);
    },
    delVal: (i: number) => dropValueTable(c, i),
    inspect: (t: RepTpl, kind: RepKind, sheet?: string, head?: number, keep = false) =>
      inspectTpl(c, t, kind, sheet, head, keep, c.r.rec?.of),
    inspectSub: (t: RepTpl, id: string, kind: RepKind, head: number, keep: boolean) =>
      inspectSub(c, t, id, kind, head, keep),
    takeTpl: (t: RepTpl, kind: RepKind, keep: boolean) => takeTpl(c, t, kind, keep),
    upload: () => uploadTpl(c),
    answerSame: (replace: boolean) => answerSame(c, replace),
    // «Νέο έντυπο από αυτό» of «Αρχή»: a file the user brought before
    startTpl: async (t: RepTpl) => {
      c.upd({ name: nameFor(c, t.name) });
      await takeTpl(c, t, c.r.kind, false);
      c.setStep(STEP.kind, true);
    },
    startBuild: (o: BuildOpts, name: string, jump = false, blank = false, pre?: BuildPre) =>
      startBuild(c, o, name, jump, blank, pre),
    setKind: (kind: RepKind) => setKind(c, kind),
    openExcel: () => openExcel(c),
    onPick: (ref: string) => pickCell(c, ref),
    missing: (i: number) => missingText(c, i),
    canGo: (i: number) => !missingText(c, i),
    save: (andRun: boolean) => saveForm(c, andRun, ids, d),
    goStep: (i: number) => {
      c.setPicking(null);
      // a table with numbers has no «Ποιους αφορά» and no «Ποιοι μπαίνουν»: those steps show the open table with rows
      if (i === STEP.kind || i === STEP.pick) c.setVi(-1);
      c.setStep(i);
    },
    pickSample: (n: number) => {
      c.setSampleS(n);
      setSample(c.r.id, n);
      c.setPage(1);
    },
  };
}

/** Everything the form page draws from and calls. */
export type ReportPageModel = ReturnType<typeof useReportPage>;

// what the steps «Ποιους αφορά», «Ποιοι μπαίνουν» and «Στήλες» read: the numbers of the kinds, the open table with
// its people, and the open column (`view` names the step and the table on view)
const usePickSteps = (a: OpenPickIn & { today: string }, view: string, saved: boolean) => ({
  open: useOpenPick(a),
  kindCount: useKindCounts(a.state, a.d),
  thingCount: useThingCounts(a.state, a.today, a.d),
  recNames: useRecNames(a.state, a.r, a.cti, a.today, a.d),
  cv: useColsView(view),
  asks: useMapAsks(saved),
});

// the open table of many offices: its answer, and the rows of the paper as the list of the pane names them
function officePart(r: Report, cti: number, offices: (OfficeAnswer | undefined)[], own: string[] | null, many: boolean) {
  const officeAnswer = offices[cti];
  const rows = officeRowsOf((cti ? r.more?.[cti - 1] : r)?.rec, officeAnswer);
  return { many, officeAnswer, recNames: rows === undefined ? own : rows && rowNames(rows) };
}

/** The model of the form page: state, actions, who is in, the picture, and the question before changes are lost. */
export function useReportPage(props: PageProps) {
  const { state, today, run } = useStore();
  const toast = useToast();
  const tpls = tplsOf(state);
  const editing = !!props.r && repsOf(state).some((x) => x.id === props.r!.id);
  const S = usePageState(state, props);
  const c: PageCtx = { ...S, state, today, run, toast, tpls, props };
  const { r, mode, build } = S;
  const fold = { open: S.folds, toggle: (k: string) => S.setFolds((o) => ({ ...o, [k]: !o[k] })) };
  const vals: ValueTable[] = r.vals || [];
  const bandItems = useBandItems(c);
  const bandIds = bandItems.map((x) => x.id);
  // something changed since the page opened: back, Esc and a change of screen ask before it is thrown away. The
  // template comes late when an existing form opens, and changes mode / build / r with it.
  const snap = formSnap(r, build, mode, S.signers);
  useEffect(() => {
    if (S.ready && S.base == null) S.setBase(snap);
  }, [S.ready, S.base, snap]);
  const dirty = isFormDirty(S.base, snap, S.busy);
  const d = repDate(r, today);
  useStart(c);
  const many = useManyOffices();
  const offices = useOfficeRows(r, d, many);
  const data = usePageData(c, d, offices);
  const acts = pageActions(c, data.ids, d);
  // unsaved changes: the question when the screen changes (shared/lib/pending.ts); «Πέτα» closes the page
  usePending(dirty, {
    label: 'Έντυπο «' + formName(c) + '»',
    save: () => acts.save(false),
    discard: props.onClose,
    bar: false,
  });
  const back = () => {
    if (dirty) S.setLeaving(true);
    else props.onClose();
  };
  useEscape(() => {
    if (S.picking) S.setPicking(null);
    else back();
  });
  const cti = Math.min(S.ti, (r.more || []).length); // the table the steps 1 to 3 speak about (0 = the first)
  const nop = onlyValues(c);
  const picks = usePickSteps({ state, today, r, upd: S.upd, d, p: data.p, cti }, S.step + ':' + cti + ':' + S.vi, editing);
  // the signatures of the paper: own ones, none, those of the Ρυθμίσεις, or (a file of the user) those of the file
  const sigN = r.sigs ? S.sigN(r) : mode === 'build' ? (build?.sig === 'none' ? 0 : S.sigN()) : null;
  const why6 = acts.missing(6);
  const tabs = { r, mode, build };
  const facts: FlowFacts = { r, mode, build, tpl: S.tpl, editing, quick: S.quick, nop, tinfo: data.tinfo, sigN, need: why6, name: formName(c), tab: openTab(tabs, cti), map: mapSay(S, cti, picks.asks) };
  return {
    ...S,
    ...data,
    ...acts,
    ...tableActions(c, acts.goStep),
    line: lineShown(S.step, tabs),
    okind: openKind(tabs, cti),
    state,
    tpls,
    editing,
    onClose: props.onClose,
    fold,
    vals,
    vsel: Math.min(S.vi, vals.length - 1),
    bandItems,
    bandIds,
    bands: bandsOf(bandIds, r.bands),
    nop,
    facts,
    names: stepNames(mode, openKind(tabs, cti), recOf(r, cti)),
    dirty,
    d,
    back,
    tname: (i: number) => tabName(tabs, i),
    lbls: (data.prev.pv?.counts || []).map((x, i) => ({ i, t: sampleLabel(x) })).filter((x) => x.t),
    why6,
    cti,
    ...picks,
    ...officePart(r, cti, offices, picks.recNames, many),
  };
}
