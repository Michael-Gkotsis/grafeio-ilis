// The left column of «Εκτύπωση θαλάμων»: what, which θάλαμοι and the options of each paper.
//
// Purpose: `PrintSide` draws the model's choices.
// Does NOT: hold state (model/useRoomPrint.ts).
// Owner layer: renderer/features/room-print.
// Covering test: test/room-print-window.test.ts.
import type { RoomWhat } from '../../../../core/rooms/paper';
import { DateField, Segmented } from '../../../shared/ui';
import { PrintTick, PrintTicks } from '../../../shared/ui/print';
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
        <PrintTick on={c.beds} onChange={(beds) => set({ beds })}>
          Των κρεβατιών
        </PrintTick>
        <PrintTick on={c.lockers} onChange={(lockers) => set({ lockers })}>
          Των φοριαμών
        </PrintTick>
        <PrintTick on={c.free} onChange={(free) => set({ free })}>
          Και τα ελεύθερα
        </PrintTick>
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
      <PrintTick on={c.list} onChange={(list) => set({ list })}>
        Με τη λίστα
      </PrintTick>
    </div>
  );
}

export function PrintSide({ m }: { m: RoomPrintModel }) {
  return (
    <>
      {!m.total && (
        <>
          <Segmented value={m.c.what} onChange={(what) => m.set({ what })} items={WHAT} label="Τι" />
          <PrintTicks title="Θάλαμοι" rows={m.rooms} ticked={m.ticked} onPick={(picked) => m.set({ picked })} />
        </>
      )}
      <Options m={m} />
    </>
  );
}
