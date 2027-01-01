// The side column while a press is awaited: the question of a taken bed, and «Άλλο κρεβάτι…» / «Φοριαμοί…».
//
// Purpose: `AskSide` (swap, out, cancel) and `ModeSide` (what to press, «σε άλλον θάλαμο», leave). Esc leaves both.
// Does NOT: run a rule (model/acts.ts).
// Owner layer: renderer/pages/rooms. Why: a question stays next to the drawing, never in a window.
// Covering test: test/rooms-people.test.ts.
import type { RoomPlan } from '../../../../../core/model/roomPlan';
import { roomLong } from '../../../../../core/model/roomNames';
import { whoName } from '../../../../../core/rooms/places';
import { useNav, useStore } from '../../../../shared/model';
import { Button, Select } from '../../../../shared/ui';
import { useEscape } from '../../../../shared/ui/useEscape';
import { askAnswers, freeByRoom } from '../../model/acts';
import type { Ask, Mode, Room } from '../../model/useRoom';

export function AskSide({ ask, room }: { ask: NonNullable<Ask>; room: Room }) {
  const { state } = useStore();
  useEscape(room.closeAsk);
  const at = room.slotOf(ask.item, ask.slot);
  if (!at) return null;
  const q = askAnswers(state, at, ask.who);
  return (
    <section className="rooms__ask" aria-label={q.text}>
      <h2 className="rooms__side-title">{whoName(state, ask.who)}</h2>
      <p>{q.text}</p>
      {q.answers.map((a) => (
        <div key={a.label} className="rooms__answer">
          <Button variant="outline" size="sm" onClick={() => void room.answer(a.cmd, ask.who)}>
            {a.label}
          </Button>
          {a.note && <span>{a.note}</span>}
        </div>
      ))}
      <Button variant="ghost" size="sm" onClick={room.closeAsk}>
        Άκυρο
      </Button>
    </section>
  );
}

export function ModeSide({ mode, plan, room }: { mode: NonNullable<Mode>; plan: RoomPlan; room: Room }) {
  const { state } = useStore();
  const nav = useNav();
  useEscape(room.stop);
  const bed = mode.t === 'bed';
  const others = freeByRoom(state, plan.id, bed);
  const go = (n: string) => nav.set({ rmId: Number(n), rmWho: mode.who, rmLock: bed ? undefined : '1' });
  const free = (n: number) =>
    n === 1 ? (bed ? '1 ελεύθερο' : '1 ελεύθερος') : `${n} ${bed ? 'ελεύθερα' : 'ελεύθεροι'}`;
  return (
    <section>
      <h2 className="rooms__side-title">{whoName(state, mode.who)}</h2>
      <p role="status">{bed ? 'Πάτα ένα κρεβάτι.' : 'Πάτα τους φοριαμούς του.'}</p>
      {others.length > 0 && (
        <Select aria-label="Σε άλλον θάλαμο" value="" onChange={(e) => go(e.target.value)}>
          <option value="" disabled>
            Σε άλλον θάλαμο…
          </option>
          {others.map((o) => (
            <option key={o.room} value={o.room}>
              {roomLong(state.settings, o.room)} ({free(o.free)})
            </option>
          ))}
        </Select>
      )}
      <div className="rooms__acts">
        <Button variant={bed ? 'outline' : 'default'} size="sm" onClick={room.stop}>
          {bed ? 'Άκυρο' : 'Τέλος'}
        </Button>
      </div>
    </section>
  );
}
