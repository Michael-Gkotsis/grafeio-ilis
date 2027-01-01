// The right column of the page of one θάλαμος.
//
// Purpose: `RoomColumn` picks what it shows: a question, a mode, a man, a place, a piece, or the people who miss a
//   place; «Μοίρασε όσους λείπουν» stays at the bottom.
// Does NOT: hold state (model/useRoom.ts).
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-people.test.ts.
import type { RoomPlan } from '../../../../../core/model/roomPlan';
import { useReadOnly, useStore } from '../../../../shared/model';
import { Button } from '../../../../shared/ui';
import { noBedHere, noLockHere, type PersonRow } from '../../model/people';
import type { Room } from '../../model/useRoom';
import { ManSide } from './ManSide';
import { AskSide, ModeSide } from './ModeSide';
import { People, type RowActs } from './PeopleList';
import { PieceSide } from './PieceSide';
import { BedSide, LockSide } from './PlaceSide';

interface Props {
  plan: RoomPlan;
  room: Room;
  drag: Pick<RowActs, 'onDrag' | 'dragged'>;
  onSpread: () => void;
}

function Missing({ title, rows, ...acts }: { title: string; rows: PersonRow[] } & RowActs) {
  if (!rows.length) return null;
  return (
    <section>
      <h3 className="rooms__h">
        {title}
        <span>{rows.length}</span>
      </h3>
      <People rows={rows} {...acts} />
    </section>
  );
}

function Body({ plan, room, drag }: Omit<Props, 'onSpread'>) {
  const { state, today } = useStore();
  const { sel, mode, ask } = room;
  if (ask) return <AskSide ask={ask} room={room} />;
  if (mode) return <ModeSide mode={mode} plan={plan} room={room} />;
  if (sel?.t === 'piece') {
    const item = plan.items.find((i) => i.id === sel.id);
    if (item) return <PieceSide item={item} />;
  }
  if (sel?.t === 'place') {
    const at = room.slotOf(sel.item, sel.slot);
    const Side = at?.bed ? BedSide : LockSide;
    if (at) return <Side key={`${sel.item}:${sel.slot}`} at={at} plan={plan} room={room} drag={drag} />;
  }
  const noBed = noBedHere(state, plan, today);
  const noLock = noLockHere(state, plan);
  return (
    <>
      {sel?.t === 'who' && <ManSide key={sel.who} who={sel.who} plan={plan} room={room} />}
      <Missing title="Χωρίς κρεβάτι" rows={noBed} onPick={room.pick} {...drag} />
      <Missing title="Χωρίς φοριαμό" rows={noLock} onPick={room.pick} {...drag} />
      {!sel && !noBed.length && !noLock.length && <p className="rooms__more">Όλοι έχουν κρεβάτι και φοριαμό.</p>}
    </>
  );
}

export function RoomColumn({ onSpread, ...props }: Props) {
  const { state } = useStore();
  const ro = useReadOnly();
  const missing = noBedHere(state, props.plan, '').length + noLockHere(state, props.plan).length;
  return (
    <div className="rooms__side">
      <div className="rooms__scroll">
        <Body {...props} />
      </div>
      {!ro && missing > 0 && (
        <div className="rooms__foot">
          <Button size="sm" onClick={onSpread}>
            Μοίρασε όσους λείπουν
          </Button>
        </div>
      )}
    </div>
  );
}
