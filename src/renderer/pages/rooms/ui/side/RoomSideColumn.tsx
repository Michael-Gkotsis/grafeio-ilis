// The right column of the page of one θάλαμος.
//
// Purpose: `RoomColumn` picks what it shows: a question, a mode, a man, a place, a piece, or the people who miss a
//   place; «Μοίρασε όσους λείπουν» stays at the bottom.
// Does NOT: hold state (model/useRoom.ts).
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-people.test.ts.
import type { RoomPlan } from '../../../../../core/model/roomPlan';
import { useReadOnly, useStore } from '../../../../shared/model';
import { Button } from '../../../../shared/ui';
import { noBedCadre, noLockCadre, outsideCadre } from '../../model/cadre';
import { openKinds } from '../../model/kinds';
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

/** Who misses a place in this θάλαμος: of στελέχη for their own, of soldiers for theirs. */
function useMissing(plan: RoomPlan, today: string) {
  const { state } = useStore();
  const open = openKinds(state.settings);
  if (plan.kind === 'c') return { noBed: noBedCadre(state), noLock: noLockCadre(state, plan), open };
  return { noBed: noBedHere(state, plan, today), noLock: noLockHere(state, plan), open };
}

// «Μένουν έξω 12», folded: each can be marked as living in.
function Outside({ room }: Pick<Props, 'room'>) {
  const { state } = useStore();
  const ro = useReadOnly('order');
  const rows = outsideCadre(state);
  if (!rows.length) return null;
  return (
    <details className="rooms__outside">
      <summary>Μένουν έξω {rows.length}</summary>
      <ul className="rooms__people">
        {rows.map((r) => (
          <li key={r.who} className="rooms__out">
            <button type="button" className="rooms__person" onClick={() => room.pick(r.who)}>
              <span className="rooms__name">{r.name}</span>
            </button>
            {!ro && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void room.send({ t: 'setLivesIn', cids: [r.who.slice(2)], on: true })}
              >
                Μένει εδώ
              </Button>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}

function Body({ plan, room, drag }: Omit<Props, 'onSpread'>) {
  const { today } = useStore();
  const { sel, mode, ask } = room;
  const { noBed, noLock } = useMissing(plan, today);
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
  const own = plan.kind === 'c';
  // nobody here yet: «Όλοι έχουν κρεβάτι» says nothing
  const lived = plan.items.some((i) => i.slots?.some((slot) => slot.who?.length));
  return (
    <>
      {sel?.t === 'who' && <ManSide key={sel.who} who={sel.who} plan={plan} room={room} />}
      <Missing title={own ? 'Στελέχη χωρίς κρεβάτι' : 'Χωρίς κρεβάτι'} rows={noBed} onPick={room.pick} {...drag} />
      <Missing title="Χωρίς φοριαμό" rows={noLock} onPick={room.pick} {...drag} />
      {!sel && lived && !noBed.length && !noLock.length && <p className="rooms__more">Όλοι έχουν κρεβάτι και φοριαμό.</p>}
      {own && <Outside room={room} />}
    </>
  );
}

export function RoomColumn({ onSpread, ...props }: Props) {
  const { noBed, noLock } = useMissing(props.plan, '');
  const ro = useReadOnly('order');
  return (
    <div className="rooms__side">
      <div className="rooms__scroll">
        <Body {...props} />
      </div>
      {!ro && noBed.length + noLock.length > 0 && (
        <div className="rooms__foot">
          <Button size="sm" onClick={onSpread}>
            Μοίρασε όσους λείπουν
          </Button>
        </div>
      )}
    </div>
  );
}
