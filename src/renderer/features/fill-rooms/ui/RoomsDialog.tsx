// «Συμπλήρωση μόνο από θαλάμους»: the rooms the next auto-fill takes people from.
// Purpose: `RoomsDialog`, one checkbox per room with how many of the duty pool are in it; none ticked = all rooms.
// Does NOT: keep the choice (useFillRooms holds it only until the next fill) or fill anything.
// Owner layer: renderer/features/fill-rooms. Why: Michael 13/11, «γέμισε μόνο από τους θαλάμους 3 και 4».
// Covering test: test/fill-rooms.test.ts.
import { useMemo, useState } from 'react';
import { roomCfg, roomName } from '../../../../shared/domain';
import { dutyPool } from '../../../../shared/rules';
import { roomNumbers } from '../model/roomList';
import { useStore } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';

/** Props of `RoomsDialog`. */
export interface RoomsDialogProps {
  /** Room numbers ticked now (empty = all). */
  value: number[];
  /** Gets the room numbers, ascending; [] = all rooms. */
  onSave: (v: number[]) => void;
  onClose: () => void;
}

/** The rooms of the settings, plus any room a soldier of the duty pool is in. */
export function RoomsDialog({ value, onSave, onClose }: RoomsDialogProps) {
  const { state } = useStore();
  const [on, setOn] = useState<number[]>(value);
  const count = useMemo(() => {
    const m = new Map<number, number>();
    for (const p of dutyPool(state)) if (p.room != null) m.set(p.room, (m.get(p.room) || 0) + 1);
    return m;
  }, [state.people, state.settings.lists]);
  const rooms = roomNumbers(roomCfg(state.settings).n, count.keys());
  const flip = (r: number) =>
    setOn((o) => (o.includes(r) ? o.filter((x) => x !== r) : [...o, r].sort((a, b) => a - b)));
  const done = (v: number[]) => {
    onSave(v);
    onClose();
  };
  const footer = (
    <>
      <Button variant="ghost" onClick={() => done([])}>
        Όλοι οι θάλαμοι
      </Button>
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      <Button onClick={() => done(on)}>Εντάξει</Button>
    </>
  );
  return (
    <Dialog
      title="Συμπλήρωση μόνο από θαλάμους"
      description="Μόνο για την επόμενη αυτόματη συμπλήρωση (της μέρας ή του ΠΣΚ). Μετά ξαναγυρίζει σε όλους."
      onClose={onClose}
      footer={footer}
    >
      <div className="rooms-pick">
        {rooms.map((r) => (
          <label key={r} className="ui-checkrow">
            <input type="checkbox" className="ui-check" checked={on.includes(r)} onChange={() => flip(r)} />{roomName(state.settings, r)}{' '}
            <span className="muted">({count.get(r) || 0})</span>
          </label>
        ))}
      </div>
      <p className="note" style={{ margin: '10px 0 0' }}>
        Κανένας επιλεγμένος = όλοι. Η σειρά δικαιοσύνης και οι κανόνες μένουν ίδιοι· οι μόνιμοι Λ/Υ και Δ/Υ μπαίνουν
        όπως πάντα.
      </p>
    </Dialog>
  );
}
