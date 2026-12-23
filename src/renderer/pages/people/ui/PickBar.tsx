// The bar of the «Επιλογή» mode of Στρατιώτες: who is ticked, «Όλος ο θάλαμος», «Όλη η ΕΣΣΟ», «Υπηρεσίες…» and «Εκτός δύναμης…».
// Purpose: `PickBar`.
// Does NOT: keep the ticks (model/pick.ts `usePick`) or run the move (features/leave-strength).
// Owner layer: renderer/pages/people. Why: PR 2.1.
// Covering test: test/pr21-leave-view.test.ts.
import type { Person } from '../../../../core/model/person';
import { roomLong, roomsOn } from '../../../../core/model/roomNames';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { useStore } from '../../../shared/model';
import { Button, Select, type ValueEvent } from '../../../shared/ui';
import { essoPids, pickSay, roomPids } from '../model/pick';
import type { usePick } from '../model/pick';

/** Props of {@link PickBar}. */
export interface PickBarProps {
  pick: ReturnType<typeof usePick>;
  people: readonly Person[];
  /** The rooms `[room, count]` and the ΕΣΣΟ rows (`txt`) of the people. */
  rooms: [number, number][];
  essos: readonly { txt: string }[];
  /** The people shown now: «Όλοι όσοι φαίνονται». */
  shown: readonly Person[];
  onLeave: () => void;
  /** Opens «Χωρίς υπηρεσία ως…» (PR 2.4). */
  onSkip: () => void;
}

/** The bar. */
export function PickBar({ pick, people, rooms, essos, shown, onLeave, onSkip }: PickBarProps) {
  const { state } = useStore();
  return (
    <div className="pickbar" role="toolbar" aria-label="Επιλογή στρατιωτών">
      <b>{pickSay(pick.picked.size)}</b>
      {roomsOn(state.settings) && (
      <Select
        className="ui-select"
        aria-label="Όλος ο θάλαμος"
        value=""
        onChange={(e: ValueEvent) => e.target.value && pick.add(roomPids(people, +e.target.value))}
      >
        <option value="">Όλος ο θάλαμος…</option>
        {rooms.map(([r, n]) => (
          <option key={r} value={String(r)}>
            {roomLong(state.settings, r)} · {n}
          </option>
        ))}
      </Select>
      )}
      {essos.length > 0 && (
        <Select
          className="ui-select"
          aria-label="Όλη η ΕΣΣΟ"
          value=""
          onChange={(e: ValueEvent) => e.target.value && pick.add(essoPids(people, e.target.value))}
        >
          <option value="">Όλη η ΕΣΣΟ…</option>
          {essos.map(({ txt }) => (
            <option key={txt} value={txt}>
              ΕΣΣΟ {txt}
            </option>
          ))}
        </Select>
      )}
      <Button variant="outline" onClick={() => pick.add(shown.filter((p) => p.active).map((p) => p.id))}>
        Όλοι όσοι φαίνονται
      </Button>
      <Button variant="ghost" onClick={pick.clear} disabled={!pick.picked.size} why="Δεν έχεις τικάρει κανέναν">
        Καθάρισε
      </Button>
      {dutyShows(state.settings).guard && (
        <Button variant="outline" disabled={!pick.picked.size} why="Τίκαρε πρώτα στρατιώτες" onClick={onSkip}>
          Υπηρεσίες…
        </Button>
      )}
      <Button variant="destructive" disabled={!pick.picked.size} why="Τίκαρε πρώτα στρατιώτες" onClick={onLeave}>
        Εκτός δύναμης…
      </Button>
      <Button variant="outline" onClick={pick.stop}>
        Τέλος επιλογής
      </Button>
    </div>
  );
}
