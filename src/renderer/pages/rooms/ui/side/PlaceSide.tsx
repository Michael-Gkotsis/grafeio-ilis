// The side column for a chosen place: a free, broken or kept bed, or a φοριαμός with its people.
//
// Purpose: `BedSide` = «Βάλε άτομο» and the states; `LockSide` = its people with «×», «Βάλε κι άλλον» and the states.
// Does NOT: run a rule (model/useRoom.ts); each press is one command.
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-people.test.ts.
import { useState } from 'react';
import type { RoomPlan, WhoRef } from '../../../../../core/model/roomPlan';
import { refOf, whoName } from '../../../../../core/rooms/places';
import { lockDoors, slotCode } from '../../../../../core/rooms/pieces';
import type { SlotAt } from '../../../../../core/rooms/roomIndex';
import { roomIndex } from '../../../../../core/rooms/roomIndex';
import { useReadOnly, useStore } from '../../../../shared/model';
import { Button } from '../../../../shared/ui';
import { bedChoices, lockChoices } from '../../model/cadre';
import { openKinds } from '../../model/kinds';
import { bedName, first } from '../../model/people';
import type { Room } from '../../model/useRoom';
import { stateWord } from '../../model/view';
import { PeopleSearch, type RowActs } from './PeopleList';

interface SideProps {
  at: SlotAt;
  plan: RoomPlan;
  room: Room;
  drag: Pick<RowActs, 'onDrag' | 'dragged'>;
}

// «Κράτα το για…»: one line of text.
function Hold({ at, room }: Pick<SideProps, 'at' | 'room'>) {
  const [open, setOpen] = useState(false);
  const [txt, setTxt] = useState('');
  const save = () => void room.send({ t: 'setPlace', ...refOf(at), st: 'hold', txt });
  if (!open)
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        {at.bed ? 'Κράτα το για…' : 'Κράτα τον για…'}
      </Button>
    );
  return (
    <form
      className="rooms__hold"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <input
        className="ui-input"
        aria-label="Για ποιον"
        placeholder="Για ποιον"
        maxLength={40}
        // biome-ignore lint/a11y/noAutofocus: the field the press just opened
        autoFocus
        value={txt}
        onChange={(e) => setTxt(e.target.value)}
      />
      <Button size="sm" type="submit" disabled={!txt.trim()} why="Λείπει: Για ποιον">
        Κράτα
      </Button>
    </form>
  );
}

// «Χαλασμένο», «Κράτα το για…», «Ξανά ελεύθερο».
function States({ at, room }: Pick<SideProps, 'at' | 'room'>) {
  const st = at.item.slots![at.i].st;
  const set = (next: 'off' | null) => void room.send({ t: 'setPlace', ...refOf(at), st: next });
  const broken = at.bed ? 'Χαλασμένο' : 'Χαλασμένος';
  const freed = at.bed ? 'Ξανά ελεύθερο' : 'Ξανά ελεύθερος';
  return (
    <div className="rooms__acts">
      {st !== 'off' && (
        <Button variant="outline" size="sm" onClick={() => set('off')}>
          {broken}
        </Button>
      )}
      {!st && !at.live.length && <Hold at={at} room={room} />}
      {st && (
        <Button variant="outline" size="sm" onClick={() => set(null)}>
          {freed}
        </Button>
      )}
    </div>
  );
}

const stateLine = (at: SlotAt): string => {
  const slot = at.item.slots![at.i];
  if (!slot.st) return '';
  const word = stateWord(slot.st);
  const text = at.bed ? word : word.replace(/ο$/, 'ος');
  return slot.st === 'hold' ? `${text} για ${slot.txt ?? ''}` : text;
};

export function BedSide({ at, plan, room, drag }: SideProps) {
  const { state } = useStore();
  const ro = useReadOnly('order');
  const st = at.item.slots![at.i].st;
  return (
    <section>
      <h2 className="rooms__side-title">{first(bedName(at))}</h2>
      <p className="rooms__side-sub">{stateLine(at) || 'Ελεύθερο'}</p>
      {!ro && (
        <>
          <States at={at} room={room} />
          {st !== 'off' && (
            <PeopleSearch
              title="Βάλε άτομο"
              groups={bedChoices(state, plan, openKinds(state.settings))}
              onPick={(who) => room.place(who, at.item.id, at.i)}
              {...drag}
            />
          )}
        </>
      )}
    </section>
  );
}

// One person of a φοριαμός, with his bed and «×».
function Holder({ who, at, room }: { who: WhoRef } & Pick<SideProps, 'at' | 'room'>) {
  const { state } = useStore();
  const ro = useReadOnly('order');
  const bed = roomIndex(state).bedOf.get(who);
  const name = whoName(state, who);
  // a στέλεχος is marked only among soldiers
  const marked = who.startsWith('c:') && at.plan.kind === 's';
  const note = bed ? `κρεβάτι ${bed.item.no ?? ''}` : marked ? 'στέλεχος' : 'χωρίς κρεβάτι';
  return (
    <li className={marked ? 'rooms__holder rooms__holder--cadre' : 'rooms__holder'}>
      <button type="button" className="rooms__person" onClick={() => room.pick(who)}>
        <span className="rooms__name">{name}</span>
        <span className="rooms__note-end">{note}</span>
      </button>
      {!ro && (
        <button
          type="button"
          className="rooms__x"
          aria-label={`Βγάλε τον ${name}`}
          data-tip={`Βγάλε τον ${name}`}
          onClick={() => void room.send({ t: 'giveLocker', who, on: false, ...refOf(at) })}
        >
          ×
        </button>
      )}
    </li>
  );
}

export function LockSide({ at, room, drag }: SideProps) {
  const { state } = useStore();
  const ro = useReadOnly('order');
  const st = at.item.slots![at.i].st;
  const kind = lockDoors(at.item.k) === 1 ? 'Μονός' : `${lockDoors(at.item.k)} θέσεων`;
  const count = at.live.length === 1 ? '1 άτομο' : at.live.length ? `${at.live.length} άτομα` : 'ελεύθερος';
  return (
    <section>
      <h2 className="rooms__side-title">Φοριαμός {slotCode(at.item, at.i)}</h2>
      <p className="rooms__side-sub">{stateLine(at) || `${kind} · ${count}`}</p>
      <ul className="rooms__people">
        {at.live.map((who) => (
          <Holder key={who} who={who} at={at} room={room} />
        ))}
      </ul>
      {!ro && (
        <>
          <States at={at} room={room} />
          {!st && (
            <PeopleSearch
              title={at.live.length ? 'Βάλε κι άλλον' : 'Βάλε άτομο'}
              groups={lockChoices(state, at.live, at.plan, openKinds(state.settings))}
              onPick={(who) => room.place(who, at.item.id, at.i)}
              {...drag}
            />
          )}
        </>
      )}
    </section>
  );
}
