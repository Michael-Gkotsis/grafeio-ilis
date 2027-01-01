// The blue frames over a drawing: the chosen man's bed and φοριαμοί with dashed lines between them, or a chosen place.
//
// Purpose: `Links` = the `over` layer of `PlanView`.
// Does NOT: take a press (rooms.css turns pointer events off) or draw the pieces.
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-people.test.ts.
import type { RoomItem } from '../../../../core/model/roomPlan';
import { type Box, placeBox } from '../model/boxes';

/** A place to frame. */
export interface Framed {
  item: RoomItem;
  i: number;
  bed: boolean;
}

// From the side of the bed that looks at the φοριαμός to its near side.
function line(from: Box, to: Box): string {
  const right = to.x > from.x;
  const x1 = right ? from.x + from.w : from.x;
  const x2 = right ? to.x : to.x + to.w;
  return `M${x1} ${from.y + from.h / 2}L${x2} ${to.y + to.h / 2}`;
}

export function Links({ places, S }: { places: Framed[]; S: number }) {
  const boxes = places.map((p) => ({ ...p, box: placeBox(p.item, p.i, S) }));
  const bed = boxes.find((b) => b.bed);
  return (
    <g className="rp-over">
      {bed &&
        boxes.map((b) =>
          b.bed ? null : <path key={`l-${b.item.id}-${b.i}`} className="rp-over__line" d={line(bed.box, b.box)} />,
        )}
      {boxes.map((b) => (
        <rect
          key={`${b.item.id}-${b.i}`}
          className="rp-over__frame"
          x={b.box.x}
          y={b.box.y}
          width={b.box.w}
          height={b.box.h}
        />
      ))}
    </g>
  );
}
