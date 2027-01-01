// The state and the actions of the dialog «Χάρτης…» of a services form or of the Εξοδούχοι file of another unit.
//
// Purpose: `useCellMap` loads the model of the file (main reads it), keeps the draft, the selection and the view choices,
//   runs the trial for a day and saves the map (main checks it and runs the command `setCellMap`). The row changes of
//   the form are in useRows.ts; «Το αρχείο άλλαξε» (the file is not the one that had the map) is in useMoved.ts;
//   «Άλλο φύλλο του αρχείου» is in useSide.ts: the actions then work on the draft as that sheet sees it (model/side.ts).
// Does NOT: draw anything, read a file or decide what a cell may hold (core/excel-in/cellMapEdit.ts, model/draft.ts).
// Owner layer: renderer/features/cell-map. Imports shared/ and core only.
// Why: ported from main (#585, `CellMapDialog`). A change of the draft drops the last trial: what the check tab shows is
//   always the draft as it is now.
// Covering test: test/cell-map-screen.test.ts, test/cell-map-lists-screen.test.ts, test/cell-map-outs.test.ts (the
//   dialog flow in jsdom).
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import type { ISODate } from '../../../../core/lib/dates';
import type { MapSlot } from '../../../../core/excel-in/cellMap';
import { liveGrow, mapServices, type SvcOpt } from '../../../../core/excel-in/cellMapEdit';
import { listGroups } from '../../../../core/excel-in/cellMapLists';
import { staleSets, staleText } from '../../../../core/excel-in/cellMapShare';
import type { MapScreen, MapTried } from '../../../../shared/ipc/cellMap';
import type { FormKind } from '../../../../shared/sources';
import { dnTwice } from '../../../../core/excel-in/cellMapDn';
import { useStore } from '../../../shared/model';
import type { PendingCopy } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import {
  acceptAll,
  acceptProps,
  applySlots,
  dnFix,
  dnKeep,
  draftOf,
  pickCells,
  rejectProps,
  seeSkip,
  skipSeats,
  valuesOf,
  whyNotReady,
  type Draft,
  type MapTab,
  type Show,
  type Zoom,
} from './draft';
import { carriedNew, movedWhy, MOVED_LATER_DONE } from './moved';
import { growList, seenDraft, unseenDraft, withSideProps } from './side';
import { useServicesOld } from './useOld';
import { useMoved } from './useMoved';
import { usePlaced } from './usePlaced';
import { useRows } from './useRows';
import { useSide } from './useSide';

const NO_DRAFT: Draft = { slots: [], props: [], skip: [] };
/** The text of a thrown value. */
export const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The trial of the draft for a day: the result, its error and whether it runs. A late answer of an older run is dropped. */
export function useTrial(form: FormKind) {
  const [trial, setTrial] = useState<MapTried | null>(null);
  const [trialErr, setTrialErr] = useState('');
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const run = async (req: Parameters<typeof window.api.mapTry>[1]) => {
    const n = ++seq.current;
    setBusy(true);
    setTrialErr('');
    try {
      const r = await window.api.mapTry(form, req);
      if (n !== seq.current) return;
      setTrial(r.ok ? r : null);
      if (!r.ok) setTrialErr(r.error);
    } catch (e) {
      if (n === seq.current) setTrialErr(errorText(e));
    }
    if (n === seq.current) setBusy(false);
  };
  return { trial, trialErr, busy, run, clear: () => setTrial(null) };
}

/** The sheet of the map and the sheet on the screen. */
type Lens = MutableRefObject<{ main: string; view: string; texts?: Record<string, string> }>;

/**
 * The draft, the selection and the actions on them. `onEdit` runs on every change of the draft (the trial is stale then).
 * @param lens every action works on the draft as the sheet on the screen sees it, and the draft is kept as it is saved
 */
function useDraft(onEdit: () => void, lens: Lens) {
  const [d, setD] = useState<Draft>(NO_DRAFT);
  const [dirty, setDirty] = useState(false);
  const [sel, setSel] = useState<string[]>([]);
  const edit = (change: (draft: Draft) => Draft) => {
    const { main, view } = lens.current;
    setDirty(true);
    onEdit();
    setD((draft) => unseenDraft(change(seenDraft(draft, main, view)), main, view));
    setSel([]);
  };
  return {
    d,
    dirty,
    sel,
    setSel,
    edit,
    /** The proposals of another sheet enter the draft: nothing of the user changes, so the draft is not «unsaved». */
    addSideProps: (props: MapSlot[], name: string) => setD((draft) => withSideProps(draft, props, name)),
    setGrow: (state: string, on: boolean) => edit((x) => growList(x, state, on)),
    /** The answer to «Οι ΔΝ είναι και στη λίστα Εξοδούχοι» (P-178). */
    setDn: (fix: boolean) => edit(fix ? dnFix : dnKeep),
    /** A loaded or saved draft: nothing to lose, unless it is a carried map the user has not saved (`unsaved`). */
    reset: (draft?: Draft, unsaved = false) => {
      if (draft) setD(draft);
      setSel([]);
      setDirty(unsaved);
    },
    onSel: (refs: string[], add: boolean) => setSel((cur) => pickCells(cur, refs, add)),
    apply: (add: MapSlot[], drop: string[] = []) => edit((x) => applySlots(x, add, drop, lens.current.texts)),
    accept: (refs: string[]) => edit((x) => acceptProps(x, refs)),
    reject: (refs: string[]) => edit((x) => rejectProps(x, refs)),
    acceptAll: () => edit(acceptAll),
    /** An answer for old cells: the draft as it is saved changes (the cells carry their own sheet). */
    editRaw: (change: (draft: Draft) => Draft) => {
      setDirty(true);
      onEdit();
      setD(change);
      setSel([]);
    },
    setSkip: (keys: string[], on: boolean) => edit((x) => skipSeats(x, keys, on)),
    seeSkip: (keys: string[]) => edit((x) => seeSkip(x, keys)),
  };
}

/**
 * The model of the file: loaded once when the dialog opens (on the services form `first.phase` when a new service waits for
 * its rows), and again for another sheet or services form. `moveTo` = «Μετάφερε τον χάρτη σε αυτό το φύλλο» («Το αρχείο άλλαξε»).
 */
function useModel(
  form: FormKind,
  file: string | undefined,
  onLoaded: (model: MapScreen) => void,
  first: { phase?: string } = {},
) {
  const [model, setModel] = useState<MapScreen | null>(null);
  const [err, setErr] = useState('');
  const load = async (o: { sheet?: string; phase?: string; moveTo?: boolean }) => {
    setModel(null);
    setErr('');
    try {
      const m = await window.api.mapModel(form, { file, ...o });
      if (!m.ok) return setErr(m.error);
      setModel(m);
      onLoaded(m);
    } catch (e) {
      setErr('Δεν διαβάστηκε το αρχείο: ' + errorText(e));
    }
  };
  useEffect(() => {
    void load(first);
  }, []);
  return { model, err, load, setModel };
}

/**
 * What main needs to try or save the draft `d` of the loaded model: the row changes and the lists with new rows go
 * only when there are any.
 */
const reqOf = (file: string | undefined, model: MapScreen, d: Draft) => {
  const grow = liveGrow(d.grow, d.slots);
  return {
    ...(file ? { file } : {}),
    sheet: model.sheet,
    phase: model.phase,
    slots: d.slots,
    skip: d.skip,
    ...(d.skipSeen?.length ? { skipSeen: d.skipSeen } : {}),
    ...(d.keep?.length ? { keep: d.keep } : {}),
    ...(d.ops?.length ? { ops: d.ops } : {}),
    ...(grow.length ? { grow } : {}),
    ...(d.dnBoth && dnTwice(d.slots) ? { dnBoth: true } : {}),
  };
};

/** The trial of a draft for `day`; the picture is of the sheet on the screen when that is not the sheet of the map. */
const tryReq = (req: ReturnType<typeof reqOf>, day: ISODate, main: string, view: string) => ({
  ...req,
  date: day,
  ...(view !== main ? { view } : {}),
});

/** The choices of the picture: what the cells of the map show (seats, or the names of the day) and its size. */
function usePicView() {
  const [show, setShow] = useState<Show>('seats');
  const [zoom, setZoom] = useState<Zoom>('fit');
  return { show, zoom, onShow: setShow, onZoom: setZoom };
}

const SAVED_DONE = 'Αποθηκεύτηκε. Το έντυπο γεμίζει πια με τον χάρτη: γράφονται μόνο τα κελιά του.';
const SAVED_LATER = 'Αποθηκεύτηκε για αργότερα. Μέχρι να τελειώσει ο χάρτης, το έντυπο αυτό δεν βγαίνει.';

/** The selection after a click on the picture: the cells «Δείξε τα» framed are forgotten, then the cells join the selection. */
const selOf =
  (clearLook: () => void, pick: (refs: string[], add: boolean) => void) => (refs: string[], add: boolean) => {
    clearLook();
    pick(refs, add);
  };

/** The tab of the screen and the day of the trial. `run` fills the form for a day with the draft as it is now. */
export function useCheck(today: ISODate, hasTrial: boolean, run: (day: ISODate) => void, onLeave: () => void) {
  const [tab, setTab] = useState<MapTab>('map');
  const [date, setDate] = useState<ISODate>(today);
  return {
    tab,
    date,
    toMap: () => setTab('map'),
    onTab: (next: MapTab) => {
      setTab(next);
      onLeave();
      if (next === 'check' && !hasTrial) run(date);
    },
    onDate: (day: ISODate) => {
      setDate(day);
      if (tab === 'check') run(day);
    },
  };
}

/** The save of the draft: main checks it and runs the command `setCellMap`. `onSaved` runs before the dialog closes. */
function useSave(form: FormKind, file: string | undefined, onSaved: (() => void) | undefined, onClose: () => void) {
  const { refresh, state } = useStore();
  const toast = useToast();
  /**
   * @param later what the user reads after «Αποθήκευση για αργότερα»
   * @param saved runs after a successful save (the draft has nothing to lose then)
   * @param stay runs instead of closing the dialog (the switch of the sets, PC.5b)
   */
  return async (
    model: MapScreen | null,
    d: Draft,
    done: boolean,
    later: string,
    saved: () => void,
    stay?: () => void,
  ) => {
    if (!model) return;
    const r = await window.api.mapSave(form, { ...reqOf(file, model, d), done });
    if (!r.ok) return toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
    await refresh();
    saved();
    // the general file: the sets whose row changes are not these ones keep their map, and the user is told
    const stale = model.setMarks
      ? staleText(staleSets(state.settings, { hash: model.hash, phase: model.phase, sheet: model.sheet, ops: d.ops }))
      : '';
    toast({ text: (done ? SAVED_DONE : later) + (stale ? ' ' + stale : '') });
    onSaved?.();
    if (stay) stay();
    else onClose();
  };
}

/** The draft as the sheet on the screen sees it (`vd`), and what its cells show on the picture (`values`). */
function useSeen(
  model: MapScreen | null,
  d: Draft,
  at: { main: string; view: string; show: Show; date: ISODate; svcs: SvcOpt[]; outs: boolean },
) {
  const { state } = useStore();
  const { main, view, show, date, svcs, outs } = at;
  const vd = useMemo(() => seenDraft(d, main, view), [d, main, view]);
  const values = useMemo(
    () => (model ? valuesOf(model, vd, show, date, state, svcs, view, outs) : {}),
    [model, vd, view, show, date, state, svcs, outs],
  );
  return { vd, values };
}

/** What «Θα δείξω κελιά» of the service `value` tells the user. */
const pickText = (svcs: SvcOpt[], value: string) =>
  'Διάλεξε στην εικόνα τα κελιά για «' +
  (svcs.find((svc) => svc.value === value)?.label || '') +
  '» και πάτα «Άτομο υπηρεσίας».';

/** «Θα δείξω κελιά»: back to the picture, with the words of what to press there. */
const pickerOf =
  (svcs: SvcOpt[], leave: () => void, toast: ReturnType<typeof useToast>) =>
  (value: string): void => {
    leave();
    toast({ text: pickText(svcs, value) });
  };

/** What the panel offers: the services of the form (none for the Εξοδούχοι file) and the name lists. */
function useOffers(model: MapScreen | null, outs: boolean) {
  const { state } = useStore();
  const svcs = useMemo(() => (model && !outs ? mapServices(state, model.phase) : []), [state, model?.phase, outs]);
  const lists = useMemo(() => listGroups(state.settings, state.roomPlans), [state.settings, state.roomPlans]);
  return { svcs, lists };
}

/** What the user reads after «Αποθήκευση για αργότερα»; `moved` = the file changed and the carried map is saved. */
const laterOf = (moved: boolean) => (moved ? MOVED_LATER_DONE : SAVED_LATER);

/** The hook of the dialog. `onSaved` runs after a successful save, before the dialog closes. */
export function useCellMap(
  form: FormKind,
  file: string | undefined,
  onSaved: (() => void) | undefined,
  onClose: () => void,
  pending?: PendingCopy,
) {
  const { today, state } = useStore();
  const toast = useToast();
  const saveMap = useSave(form, file, onSaved, onClose);
  const outs = form === 'outs';
  const pic = usePicView();
  const t = useTrial(form);
  const lens: Lens = useRef({ main: '', view: '' });
  const draft = useDraft(t.clear, lens);
  const { d } = draft;
  const mvd = useMoved();
  const loaded = (m: MapScreen) => {
    draft.reset(draftOf(m), carriedNew(m.moved));
    leave();
    rowState.reset();
    mvd.reset(m);
  };
  const { model, err, load, setModel } = useModel(form, file, loaded, pending ? { phase: pending.phase } : {});
  const leave = () => {
    draft.setSel([]);
    t.clear();
    check.toMap();
  };
  const other = useSide({ form, file, model, onGo: leave, onProps: draft.addSideProps });
  const { main, view } = other;
  lens.current = { main, view, texts: model?.texts };
  const reload = (o: Parameters<typeof load>[0]) => {
    other.reset();
    return load(o);
  };
  const toSheet = () => model && reload({ sheet: model.sheet, phase: model.phase, moveTo: true });
  const moved = model ? mvd.props(model, () => draft.setSel([]), toSheet) : undefined;
  const { svcs, lists } = useOffers(model, outs);
  const rowState = useRows({ form, file, model, d, setModel, edit: draft.edit, onRows: mvd.shift, svcs, state, today });
  const runTry = (day: ISODate) => model && void t.run(tryReq(reqOf(file, model, d), day, main, view));
  const check = useCheck(today, !!t.trial, runTry, () => draft.setSel([]));
  const old = useServicesOld({ model, other, draft, outs, state });
  const { vd, values } = useSeen(model, d, { main, view, show: pic.show, date: check.date, svcs, outs });
  return {
    ...draft,
    ...pic,
    onSel: selOf(mvd.clearLook, draft.onSel),
    outs,
    moved,
    model,
    err,
    svcs,
    lists,
    /** The draft as the sheet on the screen sees it: what the body draws. `d` is the draft as it is saved. */
    vd,
    side: other.side,
    sideBusy: other.busy || rowState.rows.busy,
    goSide: other.go,
    view,
    rows: rowState.rows,
    ...usePlaced(pending, { model, d, svcs, onOp: rowState.rows.onOp }), // PC.4a: `placed` = the banner of a new service
    tab: check.tab,
    date: check.date,
    values,
    trial: t.trial,
    trialErr: t.trialErr,
    busy: t.busy,
    /** Why «Αποθήκευση και χρήση» is closed; empty = open. */
    why: model ? movedWhy(moved) || whyNotReady(svcs, d, t.trial, outs, old.cells.length) : 'Διαβάζεται το αρχείο',
    old,
    load: reload,
    save: (done: boolean, stay?: () => void) => saveMap(model, d, done, laterOf(mvd.on), () => draft.reset(), stay),
    onTab: check.onTab,
    onDate: check.onDate,
    pickSvc: pickerOf(svcs, leave, toast),
  };
}
