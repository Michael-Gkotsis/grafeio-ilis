// The line «12 άτομα σε θάλαμο που δεν υπάρχει» of the card «Θάλαμοι και ουλαμοί» and its question «Βάλ' τους σε θάλαμο…».
// Purpose: `RoomsBeyond` (PR 2.29, Michael M-24): the men of a removed room keep the old number in the data; the line says
//   how many they are, and one press puts all of them in a room that exists (or in no room): ONE command, ONE undo.
// Does NOT: change the room settings (the «Αποθήκευση» of the card does) or move anybody on its own.
// Owner layer: renderer/pages/settings. Why: after a smaller room count nobody knew where those men were.
// Covering test: test/pr229-room-names.test.ts.
import { useState } from 'react';
import { roomName } from '../../../../../shared/domain';
import { Alert, Button, Dialog, Select, type ValueEvent } from '../../../../shared/ui';
import { range } from '../../model/roomsView';
import type { useRooms } from '../../model/useRooms';

type RoomsModel = ReturnType<typeof useRooms>;

/** «12 άτομα σε θάλαμο που δεν υπάρχει» (1: «1 άτομο …»). */
export const beyondLine = (n: number): string => n + (n === 1 ? ' άτομο' : ' άτομα') + ' σε θάλαμο που δεν υπάρχει';

function MoveDialog({ m, onClose }: { m: RoomsModel; onClose: () => void }) {
  const [room, setRoom] = useState('');
  const done = async () => {
    if (await m.moveTo(room ? Number(room) : null)) onClose();
  };
  return (
    <Dialog
      title="Βάλ' τους σε θάλαμο"
      description={beyondLine(m.lost.length) + '. Διάλεξε πού πάνε όλοι μαζί.'}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={done}>Εντάξει</Button>
        </>
      }
    >
      <Select
        className="ui-input"
        aria-label="Θάλαμος"
        value={room}
        onChange={(e: ValueEvent) => setRoom(e.target.value)}
      >
        <option value="">Χωρίς θάλαμο</option>
        {range(m.savedN).map((r) => (
          <option key={r} value={String(r)}>
            {m.savedWord(r)}
          </option>
        ))}
      </Select>
    </Dialog>
  );
}

/** The line, with the button; nothing when every man is in a room that exists. */
export function RoomsBeyond({ m }: { m: RoomsModel }) {
  const [open, setOpen] = useState(false);
  if (!m.lost.length) return null;
  const rooms = [...new Set(m.lost.map((p) => p.room!))].sort((a, b) => a - b);
  return (
    <Alert tone="warn">
      <span>
        {beyondLine(m.lost.length)} ({rooms.map((r) => roomName(undefined, r)).join(', ')}).{' '}
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          Βάλ' τους σε θάλαμο…
        </Button>
      </span>
      {open && <MoveDialog m={m} onClose={() => setOpen(false)} />}
    </Alert>
  );
}
