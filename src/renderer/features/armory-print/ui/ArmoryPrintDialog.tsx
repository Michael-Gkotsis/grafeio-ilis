// The window «Εκτύπωση οπλαποθήκης»: the drawing or the racks at the left, the paper at the right.
//
// Purpose: `ArmoryPrintDialog` = the left column in the shared print window.
// Does NOT: hold state (model/useArmoryPrint.ts) or make any file (main does).
// Owner layer: renderer/features/armory-print. Why: a lazy chunk, loaded when «Εκτύπωση…» is pressed.
// Covering test: test/armory-print-window.test.ts.
import type { WeaponWhat } from '../../../../core/armory/paper';
import { Segmented } from '../../../shared/ui';
import { PrintTicks, PrintWindow } from '../../../shared/ui/print';
import type { DrawRoom, PrintStart } from '../model/types';
import { useArmoryPrint } from '../model/useArmoryPrint';

const WHAT: { value: WeaponWhat; label: string }[] = [
  { value: 'room', label: 'Σχέδιο' },
  { value: 'rack', label: 'Οπλοβαστός' },
];

interface Props {
  draw: DrawRoom;
  start?: PrintStart;
  onClose(): void;
}

export default function ArmoryPrintDialog({ draw, start, onClose }: Props) {
  const m = useArmoryPrint(draw, start);
  const room = m.c.what === 'room';
  return (
    <PrintWindow
      title="Εκτύπωση οπλαποθήκης"
      preview={m.preview}
      why={m.why}
      busy={m.busy}
      run={m.run}
      onClose={onClose}
    >
      <Segmented value={m.c.what} onChange={(what) => m.set({ what })} items={WHAT} label="Τι" />
      {m.tick && (
        <PrintTicks
          title={room ? 'Χώροι' : 'Οπλοβαστοί'}
          rows={m.rows}
          ticked={m.ticked}
          onPick={(keys) => m.set({ [m.c.what]: keys })}
        />
      )}
    </PrintWindow>
  );
}
