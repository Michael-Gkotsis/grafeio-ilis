// The row changes of the form in the dialog «Χάρτης…»: copy rows, delete rows, undo of the last change.
//
// Purpose: `useRows` asks main for the form with the new rows (picture, texts) and only then changes the draft; it keeps
//   the rows that wait to enter as a copy and the cells a delete took out in this session. «Αποθήκευση αντιγράφου ως…»
//   (step 4b) is `useCopyOut`.
// Does NOT: change any file (main replays the changes in memory), draw anything, or shift cells itself (model/rows.ts).
// Owner layer: renderer/features/cell-map. Imports shared/ and core only.
// Why: ported from main (#588). When main refuses a change (a row with a formula, a sheet with a table), the draft and
//   the picture stay as they were.
// Covering test: test/cell-map-rows.test.ts (the dialog flow in jsdom).
import { useRef, useState } from 'react';
import { MAX_GROW, type RowOp } from '../../../../core/excel-in/cellMap';
import { copyHours, copyPlan } from '../../../../core/excel-in/cellMapCopy';
import { aheadOnRows, backOp, shiftSlots, type Shift, type SvcOpt } from '../../../../core/excel-in/cellMapEdit';
import type { ISODate } from '../../../../core/lib/dates';
import type { AppState } from '../../../../core/model/state';
import type { MapScreen } from '../../../../shared/ipc/cellMap';
import type { FormKind } from '../../../../shared/sources';
import { useToast } from '../../../shared/ui';
import type { Draft } from './draft';
import { nothingFor } from './nothing';
import { afterRowOp, afterRowUndo, lostBy, rowOpToast, ROWS_UNDONE, type LostCells, type RowsProps } from './rows';
import { useCopyOut } from './useCopyOut';

/** What `useRows` needs from the dialog. */
export interface RowsCtx {
  form: FormKind;
  file: string | undefined;
  /** The loaded model; null while the file is read. */
  model: MapScreen | null;
  /** The draft as it is now. */
  d: Draft;
  /** Replaces the model with the answer of main for the new rows. */
  setModel(model: MapScreen): void;
  /** Changes the draft (marks it unsaved, drops the trial and the selection). */
  edit(change: (draft: Draft) => Draft): void;
  /** The services of the map's phase (empty for the Εξοδούχοι file) and the state, for the hours of a seat. */
  svcs: SvcOpt[];
  state: AppState;
  /** Today, for «has seats on some day from today on» (the question before a delete). */
  today?: ISODate;
  /** A row change was done (`op`; for an undo, its reverse): what else follows the rows («Το αρχείο άλλαξε»). */
  onRows?(op: Shift): void;
}

/** «Πόσες φορές»: a whole number from 1 to `MAX_GROW`. */
const clampTimes = (n: number): number => Math.max(1, Math.min(MAX_GROW, Math.round(n) || 1));

/** What the screen says when «Βάλ' τες στο έντυπο» picked a service: the user chooses the row to copy. */
const wantText = (svcs: SvcOpt[], value: string): string =>
  'Διάλεξε στην εικόνα τη γραμμή που μοιάζει με την υπηρεσία «' +
  (svcs.find((x) => x.value === value)?.label || '') +
  '» και πάτα «Αντίγραψε».';

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The row state of the dialog. `rows` goes to the screen; `reset` runs when another sheet or form is loaded. */
export function useRows(ctx: RowsCtx): { rows: RowsProps; reset(): void } {
  const toast = useToast();
  const copyOut = useCopyOut(ctx.form, ctx.file);
  const [clip, setClip] = useState<{ r: number; n: number } | null>(null);
  const [times, setTimes] = useState(1);
  const [svc, setSvc] = useState('');
  const [busy, setBusy] = useState(false);
  // keyed by the number of row changes after the delete: the undo of exactly that change gives its cells back
  const lost = useRef<Record<number, LostCells>>({});
  const redo = async (ops: RowOp[], change: (draft: Draft, next: MapScreen) => Draft, text: string, done: Shift) => {
    const { model, form, file } = ctx;
    if (!model || busy) return;
    setBusy(true);
    try {
      const next = await window.api.mapModel(form, { file, sheet: model.sheet, phase: model.phase, ops });
      if (!next.ok) return toast({ tone: 'bad', title: 'Δεν έγινε.', text: next.error });
      ctx.setModel(next);
      ctx.edit((draft) => change(draft, next));
      setClip(null);
      ctx.onRows?.(done);
      toast({ text });
    } catch (e) {
      toast({ tone: 'bad', title: 'Δεν έγινε.', text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };
  const onOp = (op: RowOp) => {
    // a new row or column with formulas is only on the ΗΚΑΙ screen (useGrow.ts)
    if (op.t !== 'del' && op.t !== 'copy' && op.t !== 'hide') return;
    const ops = [...(ctx.d.ops || []), op];
    const gone = lostBy(ctx.d, op);
    const forSvc = op.t === 'copy' && !!op.svc;
    lost.current[ops.length] = forSvc ? { ...gone, skip: ctx.d.skip } : gone;
    // a copy for a service: the seat cells and the proposals of its new rows
    const plan = (draft: Draft, next: MapScreen) =>
      op.t === 'copy' && op.svc
        ? copyPlan(op, shiftSlots(draft.slots, op), next.texts, ctx.svcs, (k) => copyHours(ctx.state, next.phase, k))
        : undefined;
    void redo(ops, (draft, next) => afterRowOp(draft, op, plan(draft, next)), rowOpToast(op, gone.slots.length), op);
  };
  const onWant = (value: string) => {
    setSvc(value);
    toast({ text: wantText(ctx.svcs, value) });
  };
  const onUndo = () => {
    const all = ctx.d.ops || [];
    if (!all.length) return;
    const back = lost.current[all.length];
    void redo(all.slice(0, -1), (draft) => afterRowUndo(draft, back), ROWS_UNDONE, backOp(all[all.length - 1]));
  };
  return {
    rows: {
      ops: ctx.d.ops || [],
      clip,
      busy,
      onClip: setClip,
      times,
      onTimes: (n) => setTimes(clampTimes(n)),
      svc,
      onSvc: setSvc,
      svcs: ctx.svcs,
      onWant,
      ahead: (sel) =>
        ctx.model && ctx.today && ctx.svcs.length
          ? aheadOnRows(ctx.state, ctx.model.phase, ctx.d.slots, sel, ctx.svcs, ctx.today)
          : [],
      nothing: (ref) => nothingFor(ctx.state, ctx.model, ctx.d, ctx.svcs, ref),
      onOp,
      onUndo,
      onCopy: () => (ctx.model ? void copyOut(ctx.model.sheet, ctx.d.ops || []) : undefined),
    },
    reset: () => {
      setClip(null);
      setTimes(1);
      setSvc('');
      lost.current = {};
    },
  };
}
