// The drawing of one θάλαμος with its people: press a place, drag a name.
//
// Purpose: `RoomPicture` = `PlanView` as large as its box, with the faces of the places and the frames over them.
// Does NOT: decide what a press does (model/useRoom.ts).
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-people.test.ts.
import { useMemo, useRef, type PointerEvent } from 'react';
import type { RoomItem, RoomPlan, WhoRef } from '../../../../core/model/roomPlan';
import { isBed, isLock } from '../../../../core/rooms/pieces';
import { roomIndex } from '../../../../core/rooms/roomIndex';
import { useReadOnly, useStore } from '../../../shared/model';
import { PlanView, useScale } from '../../../shared/ui/plan';
import { type Face, facesOf } from '../model/faces';
import { useNight } from '../model/useNight';
import type { Room } from '../model/useRoom';
import { pieceTitle } from '../model/view';
import { type Framed, Links } from './Links';
import { roomRender, ROOM_LOOK } from './pieces';

const label = (item: RoomItem) => pieceTitle(item, item.label ?? item.k);

// The places to frame: a chosen man's bed and doors in this drawing, or the chosen place.
function useFramed(plan: RoomPlan, room: Room): Framed[] {
  const { state } = useStore();
  const { sel, mode } = room;
  const who = mode?.who ?? (sel?.t === 'who' ? sel.who : undefined);
  if (who) {
    const { bedOf, lockersOf } = roomIndex(state);
    const bed = bedOf.get(who);
    return [...(bed ? [bed] : []), ...(lockersOf.get(who) ?? [])].filter((at) => at.plan.id === plan.id);
  }
  if (sel?.t !== 'place') return [];
  const at = room.slotOf(sel.item, sel.slot);
  return at ? [at] : [];
}

// The places a press can take now, in the modes «Άλλο κρεβάτι…» and «Φοριαμοί…».
const litIn = (mode: Room['mode'], kind: RoomPlan['kind']) =>
  mode
    ? (item: RoomItem, _i: number, face: Face) =>
        mode.t === 'bed'
          ? // a soldier has no bed in a θάλαμος of στελέχη
            !(kind === 'c' && mode.who.startsWith('p:')) && isBed(item.k) && face.state === 'free'
          : isLock(item.k) && !['off', 'hold'].includes(face.state)
    : undefined;

export function RoomPicture({
  plan,
  room,
  onDrag,
  dragged,
}: {
  plan: RoomPlan;
  room: Room;
  onDrag: (e: PointerEvent, who: WhoRef) => void;
  /** True when the last press became a drag, so its click is not a press. */
  dragged: () => boolean;
}) {
  const { state } = useStore();
  const ro = useReadOnly('order');
  const box = useRef<HTMLDivElement>(null);
  const S = useScale(box, plan.w, plan.h);
  const framed = useFramed(plan, room);
  const { mode } = room;
  const night = useNight();
  const faceOf = useMemo(
    () => {
      const on = night ? { day: night.day, settings: state.settings } : undefined;
      return facesOf(state, plan, { lit: litIn(mode, plan.kind), night: night?.at, on });
    },
    [state.people, state.cadreList, state.settings, plan, mode, night],
  );
  const render = useMemo(() => roomRender({ faceOf, press: true }), [faceOf]);
  const down = (e: PointerEvent) => {
    const place = (e.target as Element).closest('[data-plan-place]');
    const id = place?.closest('[data-plan-item]')?.getAttribute('data-plan-item');
    const item = plan.items.find((i) => i.id === id);
    const who = item && faceOf(item, Number(place!.getAttribute('data-plan-place')))?.who;
    if (who && !ro) onDrag(e, who);
  };
  return (
    <div className="rooms__sheet" ref={box} onPointerDown={down}>
      <PlanView
        plan={plan}
        scale={S}
        look={ROOM_LOOK}
        renderItem={render}
        label={label}
        onPlace={(id, i) => {
          if (!dragged()) room.press(id, i);
        }}
        onItem={(id) => {
          if (!dragged()) room.choose({ t: 'piece', id });
        }}
        over={<Links places={framed} S={S} />}
      />
    </div>
  );
}
