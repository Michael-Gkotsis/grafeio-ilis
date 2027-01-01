// The left column of «Εκτύπωση θαλάμων»: what, which θάλαμοι and the options of each paper.
//
// Purpose: `PrintSide` draws the model's choices.
// Does NOT: hold state (model/useRoomPrint.ts).
// Owner layer: renderer/features/room-print.
// Covering test: test/room-print-window.test.ts.
import type { ReactNode } from 'react';
import type { RoomWhat } from '../../../../core/rooms/paper';
import { DateField, Segmented } from '../../../shared/ui';
import type { RoomPrintModel } from '../model/useRoomPrint';

const WHAT: { value: RoomWhat; label: string }[] = [
  { value: 'plan', label: 'Κάτοψη' },
  { value: 'cover', label: 'Κάλυψη' },
  { value: 'labels', label: 'Καρτελάκια' },
];
const NAMES = [
  { value: 'yes', label: 'Με ονόματα' },
  { value: 'no', label: 'Κενή κάτοψη' },
];

function Tick(x: { on: boolean; onChange(on: boolean): void; children: ReactNode }) {
  return (
    <label className="rprint__opt">
      <input type="checkbox" checked={x.on} onChange={(e) => x.onChange(e.target.checked)} />
      {x.children}
    </label>
  );
}

function Rooms({ m }: { m: RoomPrintModel }) {
  const flip = (key: string, on: boolean) =>
    m.set({ picked: on ? [...m.ticked, key] : m.ticked.filter((k) => k !== key) });
  return (
    <>
      <div className="rprint__head">
        <h3>Θάλαμοι</h3>
        <span>
          <button type="button" className="rprint__link" onClick={() => m.set({ picked: null })}>
            Όλοι
          </button>
          <button type="button" className="rprint__link" onClick={() => m.set({ picked: [] })}>
            Κανένας
          </button>
        </span>
      </div>
      <div className="rprint__rooms">
        {m.rooms.map((r) => (
          <Tick key={r.key} on={m.ticked.includes(r.key)} onChange={(on) => flip(r.key, on)}>
            {r.name}
          </Tick>
        ))}
      </div>
    </>
  );
}

function Options({ m }: { m: RoomPrintModel }) {
  const { c, set } = m;
  if (c.what === 'cover')
    return (
      <div className="rprint__field">
        <label htmlFor="rprint-day">Ημέρα (στήλη «Απόψε»)</label>
        <DateField id="rprint-day" value={c.day} onChange={(e) => set({ day: e.target.value })} />
      </div>
    );
  if (c.what === 'labels')
    return (
      <div className="rprint__opts">
        <Tick on={c.beds} onChange={(beds) => set({ beds })}>
          Των κρεβατιών
        </Tick>
        <Tick on={c.lockers} onChange={(lockers) => set({ lockers })}>
          Των φοριαμών
        </Tick>
        <Tick on={c.free} onChange={(free) => set({ free })}>
          Και τα ελεύθερα
        </Tick>
      </div>
    );
  return (
    <div className="rprint__opts">
      <Segmented
        value={c.names ? 'yes' : 'no'}
        onChange={(v) => set({ names: v === 'yes' })}
        items={NAMES}
        label="Ονόματα"
      />
      <Tick on={c.list} onChange={(list) => set({ list })}>
        Με τη λίστα
      </Tick>
    </div>
  );
}

export function PrintSide({ m }: { m: RoomPrintModel }) {
  return (
    <div className="rprint__side">
      {!m.total && (
        <>
          <Segmented value={m.c.what} onChange={(what) => m.set({ what })} items={WHAT} label="Τι" />
          <Rooms m={m} />
        </>
      )}
      <Options m={m} />
    </div>
  );
}
