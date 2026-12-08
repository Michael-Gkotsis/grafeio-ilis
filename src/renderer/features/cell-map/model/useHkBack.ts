// The back page and the other sheets in the dialog «Χάρτης…» of an ΗΚΑΙ form (step 5c of the template map).
//
// Purpose: `useHkBack` keeps the cells of the other sheets of the file (with the name of their sheet), the open back
//   page proposals and the other sheet on the screen; it puts an answer for cells of the sheet on the screen into the
//   draft or next to it, and gives the body and the summary what they draw (`HkBack`, `BackNoteProps`).
// Does NOT: draw anything, read a file (main does; model/useSide.ts asks it for another sheet) or keep the draft of the
//   front page (useHkMap.ts does).
// Owner layer: renderer/features/cell-map. Imports shared/ and core only.
// Why: ported from main (#603, `HkMapDialog`: `side`, `bprops`, `view`, `putBack`, `dropSide`, `showSide`). The back
//   side of a form is often on its own sheet; its cells go into the same map and the same export.
// Covering test: test/cell-map-back.test.ts (the dialog flow in jsdom).
import { useMemo, useState } from 'react';
import { useLeavesAlways } from '../../../shared/model';
import type { Settings } from '../../../../core/model/settings';
import type { MapSlot } from '../../../../core/excel-in/cellMap';
import { putSlots, shiftSlots, viewSlots, type Shift } from '../../../../core/excel-in/cellMapEdit';
import { backKey, backOff, isBackSlot } from '../../../../core/excel-in/cellMapBack';
import { hkSlots, type HkDraft } from '../../../../core/excel-in/cellMapHkDraft';
import type { MapScreen } from '../../../../shared/ipc/cellMap';
import {
  freshBack,
  leavesOff,
  propsAfterPut,
  putPlan,
  sideAfterPut,
  withBackPut,
  type BackNoteProps,
  type HkBack,
} from './back';
import { sheetOf, withSkip } from './hkView';
import { useSide } from './useSide';

/** What `useHkBack` needs from the dialog. */
export interface HkBackCtx {
  file: string | undefined;
  /** The loaded model of the sheet of the front page; null while the file is read. */
  model: MapScreen | null;
  settings: Settings;
  d: HkDraft;
  /** Changes the draft (the dialog marks it «unsaved» and drops the trial). */
  edit(change: (d: HkDraft) => HkDraft): void;
  /** Cells said one by one on the sheet of the front page. */
  setOwn(add: MapSlot[], drop: string[]): void;
  setSel(refs: string[]): void;
  /** Runs before another sheet is shown or left (the dialog empties its selection and drops the trial). */
  onGo(): void;
}

const NO_SLOTS: MapSlot[] = [];
const named = (slots: MapSlot[], sheet: string): MapSlot[] => slots.map((slot): MapSlot => ({ ...slot, sheet }));
const ownSheet = (slots: MapSlot[]): MapSlot[] => slots.filter((slot) => !slot.sheet);

/** The hook. `reset` runs with every load of the file. */
export function useHkBack(ctx: HkBackCtx) {
  const { model, d } = ctx;
  const { always } = useLeavesAlways();
  // the cells of the other sheets, as the map stores them
  const [side, setSide] = useState<MapSlot[]>(NO_SLOTS);
  // the open proposals: the ones of the sheet of the front page have no sheet name
  const [bprops, setBprops] = useState<MapSlot[]>(NO_SLOTS);
  const main = model?.sheet || '';
  const all = useMemo(() => (model ? [...hkSlots(d, sheetOf(model)), ...side] : side), [d, model, side]);
  const other = useSide({
    form: 'hkai',
    file: ctx.file,
    model,
    onGo: ctx.onGo,
    onProps: (props, name) =>
      setBprops((list) => [...list, ...named(freshBack(ownSheet(props), viewSlots(all, main, name), d.skip), name)]),
  });
  const view = other.side ? other.side.sheet : '';
  const viewProps = ownSheet(viewSlots(bprops, main, view || main));
  const put = (add: MapSlot[]) => {
    const plan = putPlan(all, add, view);
    if (!view) ctx.setOwn(add, []);
    ctx.edit((x) => withBackPut(x, plan));
    setSide((list) => sideAfterPut(list, plan, view));
    setBprops((list) => propsAfterPut(list, plan, view));
    ctx.setSel([]);
  };
  const note: BackNoteProps = {
    all,
    props: viewProps,
    waiting: [...bprops.filter(isBackSlot).map((slot) => backKey(slot.item)), ...backOff(ctx.settings)],
    skip: d.skip,
    others: !!model && model.sheets.length > 1,
    leavesOff: leavesOff(ctx.settings, all),
    onLeavesAlways: always,
    onAccept: () => put(viewProps),
    onSkip: (keys) => ctx.edit((x) => withSkip(x, keys)),
  };
  const bk: HkBack = { all, props: view ? [] : viewProps, put, note };
  return {
    /** Every cell of the map, on every sheet: what the trial and the save send. */
    all,
    /** The cells of the other sheets, as the map stores them. */
    side,
    bprops,
    bk,
    /** The other sheet on the screen; empty = the sheet of the front page. */
    view,
    /** The model of the other sheet on the screen; null = the sheet of the front page. */
    sideModel: other.side,
    /** The cells and the proposals as the sheet on the screen sees them. */
    viewSlots: viewSlots(all, main, view || main),
    viewProps,
    busy: other.busy,
    go: other.go,
    put,
    /** Old cells answered on other sheets: their cells (with the name of their sheet) enter the map. */
    putOld: (add: MapSlot[]) => setSide((list) => putSlots(list, add)),
    /** Takes cells of the other sheet on the screen out of the map. */
    drop: (refs: string[]) => {
      ctx.edit((x) => x);
      setSide((list) => list.filter((slot) => !(slot.sheet === view && refs.includes(slot.ref))));
      ctx.setSel([]);
    },
    /** Cells of the sheet of the front page got another answer: a proposal on them goes. */
    taken: (refs: string[]) => setBprops((list) => list.filter((slot) => slot.sheet || !refs.includes(slot.ref))),
    /** The form got a new row or column, or lost its last one: the proposals of the front page follow their lines. */
    shift: (op: Shift) => setBprops((list) => shiftSlots(list, op)),
    /**
     * A loaded file: the cells of the other sheets of the saved map `m.saved` and the proposals of the front page.
     * @param d0 the draft of the front page
     */
    reset: (m: MapScreen, d0: HkDraft) => {
      const side0 = (m.saved && m.saved.sheet === m.sheet ? m.saved.slots : []).filter((slot) => slot.sheet);
      setSide(side0);
      setBprops(freshBack(ownSheet(m.props), [...hkSlots(d0, sheetOf(m)), ...side0], d0.skip));
      other.reset();
    },
  };
}
