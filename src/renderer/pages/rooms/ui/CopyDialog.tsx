// The window «Αντιγραφή σε άλλους…»: the drawing of a θάλαμος goes to others, without names.
//
// Purpose: `CopyDialog` = a tick list of the other rooms; the caller runs the command.
// Does NOT: save (the caller saves a draft first and says so through `saveFirst`).
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-screen.test.ts.
import { useState } from 'react';
import { useStore } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';
import { openKinds } from '../model/kinds';
import { copyTargets, type CopyTarget } from '../model/view';

/** Where the drawing goes: soldiers' rooms by number, and plans of στελέχη by id. */
export interface CopyTo {
  rooms: number[];
  into?: string[];
}

/** Props of `CopyDialog`. */
export interface CopyDialogProps {
  /** The key of the θάλαμος whose drawing is copied. */
  from: string;
  /** The drawing has changes: they are saved first. */
  saveFirst?: boolean;
  /** Why the copy cannot be made now. */
  why?: string | null;
  onCopy: (to: CopyTo) => void;
  onClose: () => void;
}

const keyOf = (t: CopyTarget): string => t.plan ?? String(t.room);

function copyTo(targets: CopyTarget[], picked: string[]): CopyTo {
  const chosen = targets.filter((t) => picked.includes(keyOf(t)));
  const into = chosen.flatMap((t) => (t.plan ? [t.plan] : []));
  return { rooms: chosen.flatMap((t) => (t.room ? [t.room] : [])), ...(into.length && { into }) };
}

/** Tick the θάλαμοι that get this drawing. */
export function CopyDialog({ from, saveFirst, why, onCopy, onClose }: CopyDialogProps) {
  const { state } = useStore();
  const targets = copyTargets(state, from, openKinds(state.settings));
  const [picked, setPicked] = useState<string[]>([]);
  const flip = (key: string) => setPicked((p) => (p.includes(key) ? p.filter((x) => x !== key) : [...p, key]));
  return (
    <Dialog
      title="Αντιγραφή σε άλλους"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Άκυρο
          </Button>
          <Button variant="outline" onClick={() => setPicked(targets.filter((t) => !t.has).map(keyOf))}>
            Όλοι όσοι δεν έχουν
          </Button>
          <Button
            disabled={!picked.length || !!why}
            why={why ?? 'Λείπει: Θάλαμος'}
            onClick={() => onCopy(copyTo(targets, picked))}
          >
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
          <li key={keyOf(t)}>
            <label>
              <input type="checkbox" checked={picked.includes(keyOf(t))} onChange={() => flip(keyOf(t))} />
              <span>{t.name}</span>
              {t.note && <span className="rooms__tick-note">{t.note}</span>}
            </label>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
