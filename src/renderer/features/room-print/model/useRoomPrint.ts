// The state of the window «Εκτύπωση θαλάμων»: the choices, the preview and the three exports.
//
// Purpose: `useRoomPrint` = everything the window draws and does.
// Does NOT: draw (ui/) or make a file (main does).
// Owner layer: renderer/features/room-print. Covering test: test/room-print-window.test.ts.
import { useMemo } from 'react';
import { paperRooms, type RoomPaper } from '../../../../core/rooms/paper';
import { useScope, useStore } from '../../../shared/model';
import { usePrintExport, usePrintPreview } from '../../../shared/model/usePrintOut';
import { offered, paperOf, tickedKeys, useChoices, whyNot } from './choices';
import { pictureMaker } from './pictures';
import type { DrawPlan } from './types';

export function useRoomPrint(draw: DrawPlan, start?: string, only?: 's' | 'c') {
  const { state, today } = useStore();
  // the window always says whose data it shows, so main never makes the paper from another office
  const { office, all, root } = useScope();
  const total = all !== null;
  const scope = total ? (root ? 'sub:' + root : 'ALL') : office?.id;
  const { c, set } = useChoices(today, start, total ? 'cover' : 'plan');
  const rooms = useMemo(
    () => (total ? [] : paperRooms(state).filter((r) => !only || r.kind === only)),
    [state, only, total],
  );
  const make = useMemo(() => pictureMaker(draw), [draw]);
  const own = paperOf(rooms, c, today);
  const paper = { ...own, ...(scope && { scope }), ...(total && only && { only }) };
  const why = total ? '' : whyNot(paper);
  const ask = (full: RoomPaper) => window.api.roomPreview(full);
  const preview = usePrintPreview(state, paper, why, make, ask);
  const out = usePrintExport(state, paper, make, (full, how) => window.api.roomExport(full, how));
  return {
    total,
    c,
    set,
    rooms: offered(rooms, c.what),
    ticked: tickedKeys(rooms, c),
    preview,
    why,
    busy: out.busy,
    run: out.run,
  };
}
export type RoomPrintModel = ReturnType<typeof useRoomPrint>;
