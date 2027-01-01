// The window «Εκτύπωση θαλάμων»: what to print at the left, the paper at the right, the three ways out at the bottom.
//
// Purpose: `RoomPrintDialog` = a full-window dialog over the θάλαμοι.
// Does NOT: hold state (model/useRoomPrint.ts) or make any file (main does).
// Owner layer: renderer/features/room-print. Why: a lazy chunk, loaded when the button is pressed.
// Covering test: test/room-print-window.test.ts.
import { PrintWindow } from '../../../shared/ui/print';
import type { DrawPlan } from '../model/types';
import { useRoomPrint } from '../model/useRoomPrint';
import { PrintSide } from './PrintSide';

interface Props {
  draw: DrawPlan;
  start?: string;
  only?: 's' | 'c';
  onClose(): void;
}

export default function RoomPrintDialog({ draw, start, only, onClose }: Props) {
  const m = useRoomPrint(draw, start, only);
  return (
    <PrintWindow title="Εκτύπωση θαλάμων" preview={m.preview} why={m.why} busy={m.busy} run={m.run} onClose={onClose}>
      <PrintSide m={m} />
    </PrintWindow>
  );
}
