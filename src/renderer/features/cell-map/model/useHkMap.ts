// The state and the actions of the dialog «Χάρτης…» of an ΗΚΑΙ form of another unit.
//
// Purpose: `useHkMap` loads the model of the file (main reads it), keeps the draft (answered headings, cells one by one,
//   «not on this form», zeros), the open proposals, the selection and the view choices, runs the trial for a day and
//   saves the map (main checks it and runs the command `setCellMap`). «Το αρχείο άλλαξε» (the file is not the one that
//   had the map) is in useMoved.ts; «Πρόσθεσε στο έντυπο» (new rows and columns of the form, step 4b) is in useGrow.ts;
//   the back page and the other sheets of the file (step 5c) are in useHkBack.ts.
// Does NOT: draw anything, read a file or find cells (core/excel-in/cellMapHk.ts, cellMapHkDraft.ts, model/hkView.ts).
// Owner layer: renderer/features/cell-map. Imports shared/ and core only.
// Why: ported from main (#594, `HkMapDialog`). A change of the draft drops the last trial: what the check tab shows is
//   always the draft as it is now. Every change runs `hkPrune`, so «not on this form» never holds a row or state that
//   has a cell.
// Covering test: test/cell-map-hk-screen.test.ts, test/cell-map-back.test.ts (the dialog flow in jsdom).
import { useEffect, useMemo, useState } from 'react';
import type { ISODate } from '../../../../core/lib/dates';
import type { Settings } from '../../../../core/model/settings';
import type { MapHead, MapSlot } from '../../../../core/excel-in/cellMap';
import type { Shift } from '../../../../core/excel-in/cellMapEdit';
import type { CrossCell } from '../../../../core/excel-in/cellMapHk';
import { hkLines } from '../../../../core/excel-in/cellMapHkLines';
import {
  HK_DRAFT0,
  hkDraftOf,
  hkPrune,
  hkShift,
  shiftHeads,
  type HkDraft,
} from '../../../../core/excel-in/cellMapHkDraft';
import type { MapScreen } from '../../../../shared/ipc/cellMap';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { backValues } from './back';
import { pickCells, type Zoom } from './draft';
import { backToHeads, hkReq, hkValues, hkView, sheetOf, withAllProps, withHead, withOwn, withSkip } from './hkView';
import { carriedNew, movedWhy, MOVED_LATER_DONE } from './moved';
import { useHkOld } from './useOld';
import { errorText, useCheck, useTrial } from './useCellMap';
import { useGrow, type GrowCtx } from './useGrow';
import { useHkBack } from './useHkBack';
import { useMoved } from './useMoved';

const SAVED_DONE = 'Αποθηκεύτηκε. Το έντυπο γεμίζει πια με τον χάρτη: γράφονται μόνο τα κελιά του.';
const SAVED_LATER = 'Αποθηκεύτηκε για αργότερα. Μέχρι να τελειώσει ο χάρτης, το έντυπο αυτό δεν βγαίνει.';

/**
 * The model of the file: loaded once when the dialog opens, and again for another sheet. `moveTo` = «Μετάφερε τον
 * χάρτη σε αυτό το φύλλο» («Το αρχείο άλλαξε»).
 */
function useHkModel(file: string | undefined, onLoaded: (model: MapScreen) => void) {
  const [model, setModel] = useState<MapScreen | null>(null);
  const [err, setErr] = useState('');
  const load = async (sheet?: string, moveTo?: boolean) => {
    setModel(null);
    setErr('');
    try {
      const opts = { file, ...(sheet ? { sheet } : {}), ...(moveTo ? { moveTo } : {}) };
      const m = await window.api.mapModel('hkai', opts);
      if (!m.ok) return setErr(m.error);
      setModel(m);
      onLoaded(m);
    } catch (e) {
      setErr('Δεν διαβάστηκε το αρχείο: ' + errorText(e));
    }
  };
  useEffect(() => {
    void load();
  }, []);
  return { model, err, load, setModel };
}

/** The draft, the open proposals, the selection and the actions on them. `onEdit` runs on every change of the draft. */
function useHkDraft(
  prune: (d: HkDraft) => HkDraft,
  onEdit: () => void,
  linesOf: (d: HkDraft, props: MapHead[]) => CrossCell[],
) {
  const [d, setD] = useState<HkDraft>(HK_DRAFT0);
  const [props, setProps] = useState<MapHead[]>([]);
  const [dirty, setDirty] = useState(false);
  const [sel, setSel] = useState<string[]>([]);
  const edit = (change: (draft: HkDraft) => HkDraft) => {
    setDirty(true);
    onEdit();
    setD((draft) => prune(change(draft)));
  };
  const answered = (refs: string[]) => {
    setProps((list) => list.filter((head) => !refs.includes(head.ref)));
    setSel([]);
  };
  return {
    d,
    props,
    dirty,
    sel,
    setSel,
    edit,
    /**
     * A loaded draft, or (with no argument) a saved one: nothing to lose, unless it is a carried map the user has not
     * saved (`unsaved`).
     */
    reset: (draft?: HkDraft, open?: MapHead[], unsaved = false) => {
      if (draft) setD(draft);
      if (open) setProps(open);
      setSel([]);
      setDirty(unsaved);
    },
    onSel: (refs: string[], add: boolean) => setSel((cur) => pickCells(cur, refs, add)),
    setHead: (ref: string, head: MapHead | null) => {
      edit((x) => withHead(x, ref, head));
      answered([ref]);
    },
    setOwn: (add: MapSlot[], drop: string[]) => {
      edit((x) => withOwn(x, add, drop));
      answered([...add.map((slot) => slot.ref), ...drop]);
    },
    back: (refs: string[]) => {
      edit((x) => backToHeads(x, refs));
      setSel([]);
    },
    acceptAll: () => {
      edit((x) => withAllProps(x, props, linesOf(x, props)));
      setProps([]);
    },
    setSkip: (keys: string[] | null) => edit((x) => withSkip(x, keys)),
    setZero: (on: boolean) => edit((x) => ({ ...x, zero: on })),
    /**
     * The form got a new row or column, or lost its last one (`op`): the draft and the open proposals follow their
     * lines. `pruneNew` checks the draft on the NEW sheet; `fresh` = the proposals of the new line; `pick` opens next.
     */
    shift: (op: Shift, pruneNew: (d: HkDraft) => HkDraft, fresh: MapHead[], pick?: string) => {
      setDirty(true);
      onEdit();
      setD((draft) => pruneNew(hkShift(draft, op)));
      setProps((list) => [...shiftHeads(list, op), ...fresh]);
      setSel(pick ? [pick] : []);
    },
  };
}

type DraftHook = ReturnType<typeof useHkDraft>;
type BackHook = ReturnType<typeof useHkBack>;

/**
 * «Πρόσθεσε στο έντυπο»: what follows the lines of the form after main did a change: the draft (checked on the new
 * sheet), the open proposals (also the ones of the back page) and the cells of «Το αρχείο άλλαξε».
 */
const lineShift =
  (draft: DraftHook, mvd: ReturnType<typeof useMoved>, hb: BackHook, settings: Settings): GrowCtx['onShift'] =>
  (op, next, fresh, pick) => {
    draft.shift(op, (d) => hkPrune(d, sheetOf(next), settings), fresh, pick);
    hb.shift(op);
    mvd.shift(op);
  };

/** The answers on the sheet of the front page: a back page proposal on an answered cell goes. */
const frontAnswers = (draft: DraftHook, hb: BackHook) => ({
  setHead: (ref: string, head: MapHead | null) => {
    hb.taken([ref]);
    draft.setHead(ref, head);
  },
  setOwn: (add: MapSlot[], drop: string[]) => {
    hb.taken([...add.map((slot) => slot.ref), ...drop]);
    draft.setOwn(add, drop);
  },
});

/** The save of the draft: main checks it and runs the command `setCellMap`. `onSaved` runs before the dialog closes. */
function useHkSave(onSaved: (() => void) | undefined, onClose: () => void) {
  const { refresh } = useStore();
  const toast = useToast();
  /**
   * @param req the draft as main needs it; null while the file is read
   * @param later what the user reads after «Αποθήκευση για αργότερα»
   * @param saved runs after a successful save (the draft has nothing to lose then)
   */
  return async (req: ReturnType<typeof hkReq> | null, done: boolean, later: string, saved: () => void) => {
    if (!req) return;
    const r = await window.api.mapSave('hkai', { ...req, done });
    if (!r.ok) return toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
    await refresh();
    saved();
    toast({ text: done ? SAVED_DONE : later });
    onSaved?.();
    onClose();
  };
}

/** The hook of the dialog. `onSaved` runs after a successful save, before the dialog closes. */
export function useHkMap(file: string | undefined, onSaved: (() => void) | undefined, onClose: () => void) {
  const { state, today } = useStore();
  const settings = state.settings;
  const saveMap = useHkSave(onSaved, onClose);
  const [zoom, setZoom] = useState<Zoom>('fit');
  const t = useTrial('hkai');
  const mvd = useMoved();
  const { model, err, load, setModel } = useHkModel(file, (m) => {
    const d0 = hkDraftOf(m.saved && m.saved.sheet === m.sheet ? m.saved : null, sheetOf(m));
    const done = new Set(d0.heads.map((head) => head.ref));
    const open = (m.heads || []).filter((head) => !done.has(head.ref));
    draft.reset(d0, open, carriedNew(m.moved));
    hb.reset(m, d0);
    t.clear();
    check.toMap();
    mvd.reset(m);
    g.reset(m.ops || []);
  });
  const draft = useHkDraft(
    (d) => (model ? hkPrune(d, sheetOf(model), settings) : d),
    t.clear,
    (d, open) => (model ? hkLines(d, open, sheetOf(model), settings) : []),
  );
  const { d, props, setSel } = draft;
  const leave = () => {
    setSel([]);
    t.clear();
  };
  const hb = useHkBack({ file, model, settings, d, edit: draft.edit, setOwn: draft.setOwn, setSel, onGo: leave });
  const g = useGrow({ file, model, setModel, onShift: lineShift(draft, mvd, hb, settings), onShow: setSel });
  const toSheet = () => model && load(model.sheet, true);
  const moved = model ? mvd.props(model, () => setSel([]), toSheet) : undefined;
  const req = () => (model ? hkReq(file, model, d, g.ops, hb.side) : null);
  const runTry = (day: ISODate) => {
    const now = req();
    if (now) void t.run({ ...now, date: day, ...(hb.view ? { view: hb.view } : {}) });
  };
  const check = useCheck(today, !!t.trial, runTry, () => setSel([]));
  const { date } = check;
  const old = useHkOld({ model, hb, draft, state, setOwn: frontAnswers(draft, hb).setOwn });
  const values = useMemo(
    () => (model ? { ...hkValues(model, d, props, date, state), ...backValues(hb.bprops), ...backValues(hb.all) } : {}),
    [model, d, props, date, state, hb.bprops, hb.all],
  );
  return {
    ...draft,
    ...frontAnswers(draft, hb),
    onSel: (refs: string[], add: boolean) => {
      mvd.clearLook();
      draft.onSel(refs, add);
    },
    moved,
    grow: g.grow,
    /** The back page and the other sheets of the file. */
    hb,
    model,
    err,
    settings,
    tab: check.tab,
    zoom,
    date,
    values,
    trial: t.trial,
    trialErr: t.trialErr,
    busy: t.busy,
    /** How many cells the map has, on every sheet; the save «for later» needs one. */
    slotsN: model ? hb.all.length : 0,
    /** The old texts of the form with no answer. */
    old,
    /** Why «Αποθήκευση και χρήση» is closed; empty = open. */
    why: model
      ? movedWhy(moved) || hkView(model, settings, d, props, t.trial?.refused, old.cells.length).why
      : 'Διαβάζεται το αρχείο',
    load,
    save: (done: boolean) => saveMap(req(), done, mvd.on ? MOVED_LATER_DONE : SAVED_LATER, () => draft.reset()),
    onZoom: setZoom,
    onTab: check.onTab,
    onDate: check.onDate,
  };
}
