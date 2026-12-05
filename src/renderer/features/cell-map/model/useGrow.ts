// «Πρόσθεσε στο έντυπο» in the dialog «Χάρτης…» of the ΗΚΑΙ: a new row or column, the undo of the last one, the copy.
//
// Purpose: `useGrow` keeps the changes of the draft (`ops`), asks main for the form after a change (picture, texts,
//   headings) and only then lets the draft follow; `useGrowBox` is the title field of the box under a label.
// Does NOT: change any file (main does the changes in memory), draw anything, or shift the draft itself (the dialog
//   does, with `hkShift`).
// Owner layer: renderer/features/cell-map. Imports shared/ and core only.
// Why: ported from main (step 4b, `HkMapDialog`). When main refuses a change (a sheet with an Excel table, a text on a
//   formula), the draft and the picture stay as they were.
// Covering test: test/cell-map-grow-screen.test.ts (the dialog flow in jsdom).
import { useState } from 'react';
import type { MapHead, RowOp } from '../../../../core/excel-in/cellMap';
import { backOp, type Shift } from '../../../../core/excel-in/cellMapEdit';
import type { MapScreen } from '../../../../shared/ipc/cellMap';
import { useToast } from '../../../shared/ui';
import { freshHeads, GROW_UNDONE, growOps, grownToast, growWhy, type GrowProps } from './grow';
import { useCopyOut } from './useCopyOut';

/** What `useGrow` needs from the dialog. */
export interface GrowCtx {
  file: string | undefined;
  /** The loaded model; null while the file is read. */
  model: MapScreen | null;
  /** Replaces the model with the answer of main for the form after the change. */
  setModel(model: MapScreen): void;
  /**
   * Main did a change (`op`; for an undo, its reverse): the draft and what else follows the lines.
   * @param next the model after the change
   * @param fresh the headings the app reads in the new line (new proposals)
   * @param pick the cell the screen opens next
   */
  onShift(op: Shift, next: MapScreen, fresh: MapHead[], pick?: string): void;
  /** Shows cells on the picture. */
  onShow(refs: string[]): void;
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The state of the changes. `reset` runs with every load of the file. */
export function useGrow(ctx: GrowCtx): { grow: GrowProps; ops: RowOp[]; reset(ops: RowOp[]): void } {
  const toast = useToast();
  const copyOut = useCopyOut('hkai', ctx.file);
  const [ops, setOps] = useState<RowOp[]>([]);
  const [busy, setBusy] = useState(false);
  const redo = async (next: RowOp[], shift: Shift, grown: boolean, text: string, pick?: string) => {
    const { model, file } = ctx;
    if (!model || busy) return;
    setBusy(true);
    try {
      const m = await window.api.mapModel('hkai', { file, sheet: model.sheet, ops: next });
      if (!m.ok) return toast({ tone: 'bad', title: 'Δεν έγινε.', text: m.error });
      ctx.setModel(m);
      setOps(next);
      ctx.onShift(shift, m, grown ? freshHeads(next, m.heads || []) : [], pick);
      toast({ text });
    } catch (e) {
      toast({ tone: 'bad', title: 'Δεν έγινε.', text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };
  const onUndo = () => {
    const last = ops[ops.length - 1];
    if (last) void redo(ops.slice(0, -1), backOp(last), false, GROW_UNDONE);
  };
  return {
    grow: {
      ops,
      notes: ctx.model?.opNotes || [],
      busy,
      onGrow: (op, pick) => void redo([...ops, op], op, true, grownToast(op), pick),
      onUndo,
      onCopy: () => (ctx.model ? void copyOut(ctx.model.sheet, ops) : undefined),
      onShow: ctx.onShow,
    },
    ops,
    reset: setOps,
  };
}

/** The title field of the box under a label, the two changes it gives and why each button is closed. */
export function useGrowBox(refCell: string, span: [number, number] | undefined, grow: GrowProps) {
  const [title, setTitle] = useState('');
  const [rows, cols] = span || [1, 1];
  return {
    title,
    setTitle,
    rows,
    cols,
    pair: growOps(refCell, span, title),
    rowWhy: growWhy(grow, title, rows, 'γραμμές'),
    colWhy: growWhy(grow, title, cols, 'στήλες'),
  };
}
