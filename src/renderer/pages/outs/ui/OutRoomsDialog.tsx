// «Άλλοι θάλαμοι αυτό το ΣΚ…»: the rooms that go out on the Saturday and the Sunday of this weekend (PR 2.21, P-098, P-233).
// Purpose: `OutRoomsDialog`: a row of room chips per day, the line of the rule under each, «Αποθήκευση» runs `setOutRooms`.
// Does NOT: change the rule of «Κανόνες υπηρεσιών» (only the days of this weekend), propose the people (the screen does) or
//   hold the pure rules (model/roomsDraft.ts).
// Owner layer: renderer/pages/outs. Why: the sergeant had no way from the screen to say other rooms for ONE weekend; the check
//   before the export reads the same rooms (`outRoomsDay`).
// Covering test: test/pr221-rooms.test.ts.
import { useState } from 'react';
import { useStore } from '../../../shared/model';
import { ownRoomName } from '../../../../shared/domain';
import { Button, Dialog, useToast } from '../../../shared/ui';
import type { ISODate } from '../../../../shared/dates';
import { dayTitle, ruleLine, startRooms, toDays, toggleRoom } from '../model/roomsDraft';

/** Props of {@link OutRoomsDialog}. */
export interface OutRoomsDialogProps {
  /** The Saturday and the Sunday of the weekend. */
  days: ISODate[];
  /** Every room of the unit, ascending. */
  rooms: number[];
  onClose: () => void;
}

/** The dialog. A day with no room picked follows the rule again. */
export function OutRoomsDialog({ days, rooms, onClose }: OutRoomsDialogProps) {
  const { state, run, undoMark } = useStore();
  const toast = useToast();
  const [draft, setDraft] = useState(() => startRooms(state, days));
  const save = async () => {
    const done = await run({ t: 'setOutRooms', days: toDays(state, draft) }, false);
    if (!done) return;
    toast({
      text: 'Αποθηκεύτηκαν οι θάλαμοι του ΣΚ. Πάτα «Πρότεινε θαλάμους» για να μπουν στη λίστα.',
      actions: [undoMark()],
    });
    onClose();
  };
  return (
    <Dialog
      size="md"
      title="Άλλοι θάλαμοι αυτό το ΣΚ"
      description="Διάλεξε ποιοι θάλαμοι βγαίνουν κάθε μέρα. Ισχύει μόνο για αυτό το Σαββατοκύριακο: οι Κανόνες υπηρεσιών δεν αλλάζουν."
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={save}>Αποθήκευση</Button>
        </>
      }
    >
      {days.map((d) => (
        <fieldset key={d} className="outrooms">
          <legend className="outrooms__day">{dayTitle(d)}: βγαίνουν οι θάλαμοι</legend>
          <div className="outrooms__chips">
            {rooms.map((r) => (
              <button
                key={r}
                type="button"
                className="ui-chip"
                aria-pressed={draft[d].includes(r)}
                onClick={() => setDraft((x) => toggleRoom(x, d, r))}
              >
                {ownRoomName(state.settings, r) || r}
              </button>
            ))}
          </div>
          <p className="note outrooms__rule">
            {draft[d].length ? 'Οι Κανόνες λένε: ' : 'Κανένας θάλαμος δεν διαλέχτηκε: ισχύουν οι Κανόνες υπηρεσιών: '}
            {ruleLine(state, d)}.
          </p>
        </fieldset>
      ))}
    </Dialog>
  );
}
