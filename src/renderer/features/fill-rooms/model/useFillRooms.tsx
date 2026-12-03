// The rooms of the next auto-fill of «Υπηρεσίες» (empty = all), the texts that show them and their dialog.
// Purpose: `useFillRooms`, for the day and the ΠΣΚ fill buttons; `reset` after a fill brings back all rooms.
// Does NOT: save the choice anywhere (it is only for the next fill) or run the fill.
// Owner layer: renderer/features/fill-rooms. Why: Michael 13/11; kept out of screens/guard.ts for its size.
// Covering test: test/fill-rooms.test.ts.
import { useState } from 'react';
import { RoomsDialog } from '../ui/RoomsDialog';

/**
 * @returns `onlyRooms` (ascending; [] = all), `open` (shows the dialog), `lbl` («Θ3, Θ4»), `tag` (« · Θ3, Θ4» for a
 *   button), `from` (« (μόνο Θ3, Θ4)» for a toast), `arg` (`{ rooms }` for the `autofill` command, or {}), `reset`
 *   and `dialog` (the open dialog, or null)
 */
export function useFillRooms() {
  const [onlyRooms, setOnlyRooms] = useState<number[]>([]);
  const [roomsOpen, setRoomsOpen] = useState(false);
  const lbl = onlyRooms.map((n) => 'Θ' + n).join(', ');
  const some = onlyRooms.length > 0;
  return {
    onlyRooms,
    lbl,
    tag: some ? ' · ' + lbl : '',
    from: some ? ' (μόνο ' + lbl + ')' : '',
    arg: some ? { rooms: onlyRooms } : {},
    open: () => setRoomsOpen(true),
    reset: () => setOnlyRooms([]),
    dialog: roomsOpen ? (
      <RoomsDialog value={onlyRooms} onSave={setOnlyRooms} onClose={() => setRoomsOpen(false)} />
    ) : null,
  };
}
