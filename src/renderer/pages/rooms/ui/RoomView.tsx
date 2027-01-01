// One θάλαμος: its drawing with the people and the side column.
//
// Purpose: `RoomView` = the head, the keys of the colours, `RoomPicture`, `RoomColumn` and their windows.
// Does NOT: change the drawing (DrawView.tsx) or hold the choices (model/useRoom.ts).
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-screen.test.ts, test/rooms-people.test.ts.
import { type PointerEvent, useState } from 'react';
import type { WhoRef } from '../../../../core/model/roomPlan';
import { whoName } from '../../../../core/rooms/places';
import { useReadOnly, useStore } from '../../../shared/model';
import { usePersonDrag } from '../model/usePersonDrag';
import { openKinds } from '../model/kinds';
import { useRoom } from '../model/useRoom';
import type { RoomRow } from '../model/view';
import { CopyDialog, type CopyTo } from './CopyDialog';
import { Legend } from './Legend';
import { DropDialog, RoomHead } from './RoomHead';
import { RoomPicture } from './RoomPicture';
import { RoomColumn } from './side/RoomSideColumn';
import { SpreadDialog } from './SpreadDialog';

/** The page of one room that has a drawing. */
export function RoomView({ row }: { row: RoomRow }) {
  const { state, run } = useStore();
  const ro = useReadOnly();
  const plan = row.plan!;
  const room = useRoom(plan);
  const drag = usePersonDrag((who, to) => room.place(who, to.item, to.slot));
  const [ask, setAsk] = useState<'copy' | 'drop' | 'spread' | null>(null);
  const onDrag = (e: PointerEvent, who: WhoRef) => drag.start(e, who, whoName(state, who));
  const copy = (to: CopyTo) => {
    setAsk(null);
    void run({ t: 'copyRoomPlan', id: plan.id, ...to });
  };
  return (
    <div className="rooms__room">
      <RoomHead row={row} onAsk={setAsk} />
      <Legend cadre={plan.kind === 's'} />
      <div className="rooms__cols">
        <RoomPicture plan={plan} room={room} onDrag={onDrag} dragged={drag.dragged} />
        <RoomColumn
          plan={plan}
          room={room}
          drag={{ onDrag: ro ? undefined : onDrag, dragged: drag.dragged }}
          onSpread={() => setAsk('spread')}
        />
      </div>
      <div className="rooms__ghost" ref={drag.ghost} hidden />
      {ask === 'copy' && <CopyDialog from={row.key} onCopy={copy} onClose={() => setAsk(null)} />}
      {ask === 'drop' && <DropDialog row={row} onClose={() => setAsk(null)} />}
      {ask === 'spread' && <SpreadDialog plan={plan} kinds={openKinds(state.settings)} onClose={() => setAsk(null)} />}
    </div>
  );
}
