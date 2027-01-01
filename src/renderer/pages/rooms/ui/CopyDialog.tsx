// The window «Αντιγραφή σε άλλους…»: the drawing of a room goes to other rooms, without names.
//
// Purpose: `CopyDialog` = a tick list of the other rooms; the caller runs the command.
// Does NOT: save (the caller saves a draft first and says so through `saveFirst`).
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-screen.test.ts.
import { useState } from 'react';
import { useStore } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';
import { copyTargets } from '../model/view';

/** Props of `CopyDialog`. */
export interface CopyDialogProps {
  /** The room whose drawing is copied. */
  from: number;
  /** The drawing has changes: they are saved first. */
  saveFirst?: boolean;
  /** Why the copy cannot be made now. */
  why?: string | null;
  onCopy: (rooms: number[]) => void;
  onClose: () => void;
}

/** Tick the rooms that get this drawing. */
export function CopyDialog({ from, saveFirst, why, onCopy, onClose }: CopyDialogProps) {
  const { state } = useStore();
  const targets = copyTargets(state, from);
  const [picked, setPicked] = useState<number[]>([]);
  const flip = (room: number) => setPicked((p) => (p.includes(room) ? p.filter((x) => x !== room) : [...p, room]));
  return (
    <Dialog
      title="Αντιγραφή σε άλλους"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Άκυρο
          </Button>
          <Button variant="outline" onClick={() => setPicked(targets.filter((t) => !t.has).map((t) => t.room))}>
            Όλοι όσοι δεν έχουν
          </Button>
          <Button disabled={!picked.length || !!why} why={why ?? 'Λείπει: Θάλαμος'} onClick={() => onCopy(picked)}>
            Αντιγραφή
          </Button>
        </>
      }
    >
      {saveFirst && <p className="rooms__note">Θα αποθηκευτεί πρώτα η κάτοψη.</p>}
      {why && (
        <p className="rooms__why" role="alert">
          {why}
        </p>
      )}
      <ul className="rooms__ticks">
        {targets.map((t) => (
          <li key={t.room}>
            <label>
              <input type="checkbox" checked={picked.includes(t.room)} onChange={() => flip(t.room)} />
              <span>{t.name}</span>
              {t.note && <span className="rooms__tick-note">{t.note}</span>}
            </label>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
