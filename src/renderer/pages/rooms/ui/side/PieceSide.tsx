// The right column of the one-room page: the selected piece, or the room.
//
// Purpose: `PieceSide` = name, places, size and state of a piece; `RoomSide` = size and counts of the room.
// Does NOT: change anything.
// Owner layer: renderer/pages/rooms. Why: step 2 puts the people of a piece here, so the column is a part of its own.
// Covering test: test/rooms-screen.test.ts.
import type { RoomItem, RoomPlan } from '../../../../../core/model/roomPlan';
import { countsOf } from '../../../../../core/rooms/plans';
import { isBed, isLock, ROOM_PIECES } from '../../../../../core/rooms/pieces';
import { wallSize } from '../../../../../core/plan/geometry';
import { metres } from '../../../../shared/ui/plan';
import { pieceSub, pieceTitle, placeWord, stateWord } from '../../model/view';

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="rooms__line">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/** One piece. */
export function PieceSide({ item }: { item: RoomItem }) {
  const def = ROOM_PIECES.find((d) => d.k === item.k);
  const name = pieceTitle(item, def?.name ?? item.k);
  const sub = pieceSub(item);
  const size = wallSize(item);
  const slots = isBed(item.k) || isLock(item.k) ? (item.slots ?? []) : [];
  return (
    <>
      <h2 className="rooms__side-title">{name}</h2>
      {sub && <p className="rooms__side-sub">{sub}</p>}
      <dl className="rooms__lines">
        {def && <Line label="Είδος" value={def.name.replace(/…$/, '')} />}
        <Line label="Μέγεθος" value={def?.wall ? `${size.len} εκ.` : `${size.len} × ${size.depth} εκ.`} />
        {slots.map((s, i) => (
          <Line
            key={placeWord(item, i)}
            label={slots.length > 1 ? placeWord(item, i) : 'Κατάσταση'}
            value={stateWord(s.st)}
          />
        ))}
      </dl>
    </>
  );
}

/** The room, with nothing selected. */
export function RoomSide({ plan }: { plan: RoomPlan }) {
  const c = countsOf(plan);
  return (
    <dl className="rooms__lines">
      <Line label="Διαστάσεις" value={`${metres(plan.w)} × ${metres(plan.h)}`} />
      <Line label="Κρεβάτια" value={String(c.beds)} />
      <Line label="Φοριαμοί" value={String(c.lockers)} />
      {c.off > 0 && <Line label="Χαλασμένα κρεβάτια" value={String(c.off)} />}
    </dl>
  );
}
