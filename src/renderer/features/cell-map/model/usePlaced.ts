// The new service that waits for its rows when the dialog «Χάρτης…» opens (PC.4a, «Νέα υπηρεσία» › «Στο χαρτί»).
//
// Purpose: `usePlaced` runs ONCE, when the model of the right services form is loaded: it makes the copy of the rows of the
//   service `like` for the new service (`placeOp`, core/excel-in/cellMapPlace.ts) and gives it to the same `onOp` a copy made by
//   hand uses, so the seat cells, the yellow proposals and ONE undo come from the machinery of P-151/P-152. `placedNote` says
//   what was done in one sentence for the banner of the dialog.
// Does NOT: store anything (the user saves the map with «Αποθήκευση και χρήση», Michael Q17), change the unit's file or ask main.
// Owner layer: renderer/features/cell-map. Imports shared/ and core only.
// Why: the sergeant ticked the unit's Excel in «Νέα υπηρεσία»; the map must open with the rows already in, not make him find
//   the row, press «Αντίγραψε» and answer the number of times and the service again.
// Covering test: test/pc4-place.test.ts, test/pc4-place-screen.test.ts.
import { useEffect, useRef } from 'react';
import type { RowOp } from '../../../../core/excel-in/cellMap';
import { copyAdds, type MapSlot } from '../../../../core/excel-in/cellMapTypes';
import type { SvcOpt } from '../../../../core/excel-in/cellMapEdit';
import { placeOp } from '../../../../core/excel-in/cellMapPlace';
import { refRC } from '../../../../core/excel-in/cellMapShift';
import type { MapScreen } from '../../../../shared/ipc/cellMap';
import { useToast } from '../../../shared/ui';
import type { PendingCopy } from '../../../shared/model';
import type { Draft } from './draft';

/** The banner of the dialog: what the copy did. */
export interface PlacedNote {
  /** Name of the new service and of the service whose rows were copied. */
  name: string;
  like: string;
  /** New rows, the row they start below, and the cells that wait for an answer (yellow). */
  rows: number;
  under: number;
  proposals: string[];
}

/**
 * The service of the form that is the new one: the one with `id` when it is given, else the LAST with that name (two services
 * with one name cannot be told apart by the name).
 */
export const newSvcOf = (svcs: SvcOpt[], name: string, id?: string): SvcOpt | undefined =>
  id ? svcs.find((svc) => svc.value === id) : [...svcs].reverse().find((svc) => svc.label.trim() === name.trim());

/** The change of `pending` on the loaded form, or null when the rows of `like` are not on the map or the service is missing. */
export function placedOp(pending: PendingCopy, slots: MapSlot[], svcs: SvcOpt[]): RowOp | null {
  const made = newSvcOf(svcs, pending.name, pending.id);
  return made ? placeOp(slots, svcs, pending.like, made.value, pending.under) : null;
}

/**
 * The banner of the dialog: null until the copy is in the draft (it is a change in `d.ops` for the new service).
 * @param svcs the services of the form (the new one is found by `pending.name`)
 */
export function placedNote(pending: PendingCopy | undefined, d: Draft, svcs: SvcOpt[]): PlacedNote | null {
  const made = pending && newSvcOf(svcs, pending.name, pending.id);
  const op = made && (d.ops || []).find((x) => x.t === 'copy' && x.svc === made.value);
  if (!pending || !made || !op || op.t !== 'copy') return null;
  const first = op.to + 1;
  const last = op.to + copyAdds(op);
  const inside = (slot: MapSlot) => refRC(slot.ref).r >= first && refRC(slot.ref).r <= last;
  return {
    name: pending.name,
    like: svcs.find((x) => x.value === pending.like)?.label || '',
    rows: copyAdds(op),
    under: op.to,
    proposals: d.props.filter(inside).map((slot) => slot.ref),
  };
}

/** What `usePlaced` needs from the dialog. */
export interface PlacedCtx {
  model: MapScreen | null;
  d: Draft;
  svcs: SvcOpt[];
  /** The same action as a copy made by hand (`useRows`). */
  onOp(op: RowOp): void;
}

/** Makes the copy once, when the model of the set `pending.phase` is on the screen; `placed` is the banner of the dialog. */
export function usePlaced(pending: PendingCopy | undefined, ctx: PlacedCtx): { placed: PlacedNote | null } {
  const toast = useToast();
  const done = useRef(false);
  useEffect(() => {
    if (!pending || done.current || !ctx.model || ctx.model.phase !== pending.phase) return;
    // the new service is in the state a moment after the save: wait until the form lists it
    if (!newSvcOf(ctx.svcs, pending.name, pending.id)) return;
    done.current = true;
    const op = placedOp(pending, ctx.d.slots, ctx.svcs);
    if (op) return ctx.onOp(op);
    toast({
      tone: 'bad',
      title: 'Δεν μπήκαν γραμμές.',
      text:
        'Η υπηρεσία «' +
        pending.name +
        '» δεν έχει γραμμές στο έντυπο. Βάλ’ τες με το χέρι, από τις «Γραμμές του εντύπου».',
    });
  }, [ctx.model, ctx.svcs]); // eslint-disable-line react-hooks/exhaustive-deps
  return { placed: placedNote(pending, ctx.d, ctx.svcs) };
}
