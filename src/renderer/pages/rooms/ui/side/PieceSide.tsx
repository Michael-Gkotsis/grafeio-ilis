// The side column for a plain piece (a table, a door, the head of a bed).
//
// Purpose: `PieceSide` = name, places, size and state of a piece.
// Does NOT: change anything.
// Owner layer: renderer/pages/rooms.
// Covering test: test/rooms-screen.test.ts.
import type { RoomItem } from '../../../../../core/model/roomPlan';
import { isBed, isLock, ROOM_PIECES } from '../../../../../core/rooms/pieces';
import { wallSize } from '../../../../../core/plan/geometry';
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
