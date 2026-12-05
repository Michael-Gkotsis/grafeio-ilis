// The state and the actions of the dialog «Χάρτης…» of a services form of another unit.
//
// Purpose: `useCellMap` loads the model of the file (main reads it), keeps the draft, the selection and the view choices,
//   runs the trial for a day and saves the map (main checks it and runs the command `setCellMap`). The row changes of
//   the form are in useRows.ts; «Το αρχείο άλλαξε» (the file is not the one that had the map) is in useMoved.ts.
// Does NOT: draw anything, read a file or decide what a cell may hold (core/excel-in/cellMapEdit.ts, model/draft.ts).
// Owner layer: renderer/features/cell-map. Imports shared/ and core only.
// Why: ported from main (#585, `CellMapDialog`). A change of the draft drops the last trial: what the check tab shows is
//   always the draft as it is now.
// Covering test: test/cell-map-screen.test.ts (the dialog flow in jsdom).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ISODate } from '../../../../core/lib/dates';
import type { MapSlot } from '../../../../core/excel-in/cellMap';
import { mapServices } from '../../../../core/excel-in/cellMapEdit';
import type { MapScreen, MapTried } from '../../../../shared/ipc/cellMap';
import type { FormKind } from '../../../../shared/sources';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import {
  acceptAll,
  acceptProps,
  applySlots,
  draftOf,
  pickCells,
  rejectProps,
  skipSeats,
  valuesOf,
  whyNotReady,
  type Draft,
  type MapTab,
  type Show,
  type Zoom,
} from './draft';
import { carriedNew, movedWhy, MOVED_LATER_DONE } from './moved';
import { useMoved } from './useMoved';
import { useRows } from './useRows';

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

/** The draft, the selection and the actions on them. `onEdit` runs on every change of the draft (the trial is stale then). */
function useDraft(onEdit: () => void) {
  const [d, setD] = useState<Draft>(NO_DRAFT);
  const [dirty, setDirty] = useState(false);
  const [sel, setSel] = useState<string[]>([]);
  const edit = (change: (draft: Draft) => Draft) => {
    setDirty(true);
    onEdit();
    setD(change);
    setSel([]);
  };
  return {
    d,
    dirty,
    sel,
    setSel,
    edit,
    /** A loaded or saved draft: nothing to lose, unless it is a carried map the user has not saved (`unsaved`). */
    reset: (draft?: Draft, unsaved = false) => {
      if (draft) setD(draft);
      setSel([]);
      setDirty(unsaved);
    },
    onSel: (refs: string[], add: boolean) => setSel((cur) => pickCells(cur, refs, add)),
    apply: (add: MapSlot[], drop: string[] = []) => edit((x) => applySlots(x, add, drop)),
    accept: (refs: string[]) => edit((x) => acceptProps(x, refs)),
    reject: (refs: string[]) => edit((x) => rejectProps(x, refs)),
    acceptAll: () => edit(acceptAll),
    setSkip: (keys: string[], on: boolean) => edit((x) => skipSeats(x, keys, on)),
  };
}

/**
 * The model of the file: loaded once when the dialog opens, and again for another sheet or services form. `moveTo` =
 * «Μετάφερε τον χάρτη σε αυτό το φύλλο» («Το αρχείο άλλαξε»).
 */
function useModel(form: FormKind, file: string | undefined, onLoaded: (model: MapScreen) => void) {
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
    void load({});
  }, []);
  return { model, err, load, setModel };
}

/** What main needs to try or save the draft `d` of the loaded model: the row changes go only when there are any. */
const reqOf = (file: string | undefined, model: MapScreen, d: Draft) => ({
  ...(file ? { file } : {}),
  sheet: model.sheet,
  phase: model.phase,
  slots: d.slots,
  skip: d.skip,
  ...(d.ops?.length ? { ops: d.ops } : {}),
});

/** The choices of the picture: what the cells of the map show (seats, or the names of the day) and its size. */
function usePicView() {
  const [show, setShow] = useState<Show>('seats');
  const [zoom, setZoom] = useState<Zoom>('fit');
  return { show, zoom, onShow: setShow, onZoom: setZoom };
}

const SAVED_DONE = 'Αποθηκεύτηκε. Το έντυπο γεμίζει πια με τον χάρτη: γράφονται μόνο τα κελιά του.';
const SAVED_LATER = 'Αποθηκεύτηκε για αργότερα. Μέχρι να τελειώσει ο χάρτης, το έντυπο αυτό δεν βγαίνει.';

/** The hook of the dialog. `onSaved` runs after a successful save, before the dialog closes. */
export function useCellMap(
  form: FormKind,
  file: string | undefined,
  onSaved: (() => void) | undefined,
  onClose: () => void,
) {
  const { state, today, refresh } = useStore();
  const toast = useToast();
  const [tab, setTab] = useState<MapTab>('map');
  const pic = usePicView();
  const [date, setDate] = useState<ISODate>(today);
  const t = useTrial(form);
  const draft = useDraft(t.clear);
  const { d } = draft;
  const mvd = useMoved();
  const { model, err, load, setModel } = useModel(form, file, (m) => {
    draft.reset(draftOf(m), carriedNew(m.moved));
    t.clear();
    setTab('map');
    rowState.reset();
    mvd.reset(m);
  });
  const rowState = useRows({ form, file, model, d, setModel, edit: draft.edit, onRows: mvd.shift });
  const toSheet = () => model && load({ sheet: model.sheet, phase: model.phase, moveTo: true });
  const moved = model ? mvd.props(model, () => draft.setSel([]), toSheet) : undefined;
  const svcs = useMemo(() => (model ? mapServices(state, model.phase) : []), [state, model?.phase]);
  const values = useMemo(
    () => (model ? valuesOf(model, d, pic.show, date, state, svcs) : {}),
    [model, d, pic.show, date, state, svcs],
  );
  const runTry = (day: ISODate) => (model ? t.run({ ...reqOf(file, model, d), date: day }) : undefined);
  const save = async (done: boolean) => {
    if (!model) return;
    const r = await window.api.mapSave(form, { ...reqOf(file, model, d), done });
    if (!r.ok) return toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
    await refresh();
    draft.reset();
    toast({ text: done ? SAVED_DONE : mvd.on ? MOVED_LATER_DONE : SAVED_LATER });
    onSaved?.();
    onClose();
  };
  return {
    ...draft,
    ...pic,
    onSel: (refs: string[], add: boolean) => {
      mvd.clearLook();
      draft.onSel(refs, add);
    },
    moved,
    model,
    err,
    svcs,
    rows: rowState.rows,
    tab,
    date,
    values,
    trial: t.trial,
    trialErr: t.trialErr,
    busy: t.busy,
    /** Why «Αποθήκευση και χρήση» is closed; empty = open. */
    why: model ? movedWhy(moved) || whyNotReady(svcs, d, t.trial) : 'Διαβάζεται το αρχείο',
    load,
    save,
    onTab: (next: MapTab) => {
      setTab(next);
      draft.setSel([]);
      if (next === 'check' && !t.trial) void runTry(date);
    },
    onDate: (day: ISODate) => {
      setDate(day);
      if (tab === 'check') void runTry(day);
    },
    pickSvc: (value: string) => {
      setTab('map');
      draft.setSel([]);
      const label = svcs.find((svc) => svc.value === value)?.label || '';
      toast({ text: 'Διάλεξε στην εικόνα τα κελιά για «' + label + '» και πάτα «Άτομο υπηρεσίας».' });
    },
  };
}
