// The state and the actions of the dialog «Χάρτης…» of an ΗΚΑΙ form of another unit.
//
// Purpose: `useHkMap` loads the model of the file (main reads it), keeps the draft (answered headings, cells one by one,
//   «not on this form», zeros), the open proposals, the selection and the view choices, runs the trial for a day and
//   saves the map (main checks it and runs the command `setCellMap`).
// Does NOT: draw anything, read a file or find cells (core/excel-in/cellMapHk.ts, cellMapHkDraft.ts, model/hkView.ts).
// Owner layer: renderer/features/cell-map. Imports shared/ and core only.
// Why: ported from main (#594, `HkMapDialog`). A change of the draft drops the last trial: what the check tab shows is
//   always the draft as it is now. Every change runs `hkPrune`, so «not on this form» never holds a row or state that
//   has a cell.
// Covering test: test/cell-map-hk-screen.test.ts (the dialog flow in jsdom).
import { useEffect, useMemo, useState } from 'react';
import type { ISODate } from '../../../../core/lib/dates';
import type { MapHead, MapSlot } from '../../../../core/excel-in/cellMap';
import { HK_DRAFT0, hkDraftOf, hkPrune, type HkDraft } from '../../../../core/excel-in/cellMapHkDraft';
import type { MapScreen } from '../../../../shared/ipc/cellMap';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { pickCells, type MapTab, type Zoom } from './draft';
import { backToHeads, hkReq, hkValues, hkView, sheetOf, withAllProps, withHead, withOwn, withSkip } from './hkView';
import { errorText, useTrial } from './useCellMap';

const SAVED_DONE = 'Αποθηκεύτηκε. Το έντυπο γεμίζει πια με τον χάρτη: γράφονται μόνο τα κελιά του.';
const SAVED_LATER = 'Αποθηκεύτηκε για αργότερα. Μέχρι να τελειώσει ο χάρτης, το έντυπο αυτό δεν βγαίνει.';

/** The model of the file: loaded once when the dialog opens, and again for another sheet. */
function useHkModel(file: string | undefined, onLoaded: (model: MapScreen) => void) {
  const [model, setModel] = useState<MapScreen | null>(null);
  const [err, setErr] = useState('');
  const load = async (sheet?: string) => {
    setModel(null);
    setErr('');
    try {
      const m = await window.api.mapModel('hkai', { file, ...(sheet ? { sheet } : {}) });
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
  return { model, err, load };
}

/** The draft, the open proposals, the selection and the actions on them. `onEdit` runs on every change of the draft. */
function useHkDraft(prune: (d: HkDraft) => HkDraft, onEdit: () => void) {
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
    /** A loaded draft, or (with no argument) a saved one: nothing to lose. */
    reset: (draft?: HkDraft, open?: MapHead[]) => {
      if (draft) setD(draft);
      if (open) setProps(open);
      setSel([]);
      setDirty(false);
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
      edit((x) => withAllProps(x, props));
      setProps([]);
    },
    setSkip: (keys: string[] | null) => edit((x) => withSkip(x, keys)),
    setZero: (on: boolean) => edit((x) => ({ ...x, zero: on })),
  };
}

/** The hook of the dialog. `onSaved` runs after a successful save, before the dialog closes. */
export function useHkMap(file: string | undefined, onSaved: (() => void) | undefined, onClose: () => void) {
  const { state, today, refresh } = useStore();
  const settings = state.settings;
  const toast = useToast();
  const [tab, setTab] = useState<MapTab>('map');
  const [zoom, setZoom] = useState<Zoom>('fit');
  const [date, setDate] = useState<ISODate>(today);
  const t = useTrial('hkai');
  const { model, err, load } = useHkModel(file, (m) => {
    const d0 = hkDraftOf(m.saved && m.saved.sheet === m.sheet ? m.saved : null, sheetOf(m));
    const done = new Set(d0.heads.map((head) => head.ref));
    draft.reset(
      d0,
      (m.heads || []).filter((head) => !done.has(head.ref)),
    );
    t.clear();
    setTab('map');
  });
  const draft = useHkDraft((d) => (model ? hkPrune(d, sheetOf(model), settings) : d), t.clear);
  const { d, props } = draft;
  const values = useMemo(() => (model ? hkValues(model, d, props, date, state) : {}), [model, d, props, date, state]);
  const runTry = (day: ISODate) => (model ? t.run({ ...hkReq(file, model, d), date: day }) : undefined);
  const save = async (done: boolean) => {
    if (!model) return;
    const r = await window.api.mapSave('hkai', { ...hkReq(file, model, d), done });
    if (!r.ok) return toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
    await refresh();
    draft.reset();
    toast({ text: done ? SAVED_DONE : SAVED_LATER });
    onSaved?.();
    onClose();
  };
  return {
    ...draft,
    model,
    err,
    settings,
    tab,
    zoom,
    date,
    values,
    trial: t.trial,
    trialErr: t.trialErr,
    busy: t.busy,
    /** How many cells the map has; the save «for later» needs one. */
    slotsN: model ? hkView(model, settings, d, props).slots.length : 0,
    /** Why «Αποθήκευση και χρήση» is closed; empty = open. */
    why: model ? hkView(model, settings, d, props, t.trial?.refused).why : 'Διαβάζεται το αρχείο',
    load,
    save,
    onZoom: setZoom,
    onTab: (next: MapTab) => {
      setTab(next);
      draft.setSel([]);
      if (next === 'check' && !t.trial) void runTry(date);
    },
    onDate: (day: ISODate) => {
      setDate(day);
      if (tab === 'check') void runTry(day);
    },
  };
}
