// The state of the window «Εκτύπωση θαλάμων»: the choices, the preview and the three exports.
//
// Purpose: `useRoomPrint` = everything the window draws and does.
// Does NOT: draw (ui/) or make a file (main does).
// Owner layer: renderer/features/room-print. Covering test: test/room-print-window.test.ts.
import { useMemo, useRef, useState } from 'react';
import type { CardHow } from '../../../../core/card';
import { paperRooms } from '../../../../core/rooms/paper';
import { fileWhere } from '../../../shared/lib/folderTail';
import { useScope, useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { offered, paperOf, tickedKeys, useChoices, whyNot } from './choices';
import { pictureMaker } from './pictures';
import type { DrawPlan } from './types';
import { usePreview } from './usePreview';

export function useRoomPrint(draw: DrawPlan, start?: string, only?: 's' | 'c') {
  const { state, today } = useStore();
  const toast = useToast();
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
  const preview = usePreview(state, paper, why, make);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  const run = async (how: CardHow) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const r = await window.api.roomExport(await make(state, paper), how);
      if (!r) return;
      if (!r.ok) return toast({ tone: 'bad', text: r.error });
      if (how !== 'print') toast({ text: fileWhere(r.file) });
      if (r.warnings.length) toast({ tone: 'warn', text: r.warnings.join(' · ') });
    } catch (e) {
      toast({ tone: 'bad', text: String(e) });
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  return {
    total,
    c,
    set,
    rooms: offered(rooms, c.what),
    ticked: tickedKeys(rooms, c),
    preview,
    why,
    busy,
    run,
  };
}
export type RoomPrintModel = ReturnType<typeof useRoomPrint>;
