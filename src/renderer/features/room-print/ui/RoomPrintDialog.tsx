// The window «Εκτύπωση θαλάμων»: what to print at the left, the paper at the right, the three ways out at the bottom.
//
// Purpose: `RoomPrintDialog` = a full-window dialog over the θάλαμοι.
// Does NOT: hold state (model/useRoomPrint.ts) or make any file (main does).
// Owner layer: renderer/features/room-print. Why: a lazy chunk, loaded when the button is pressed.
// Covering test: test/room-print-window.test.ts.
import { Button, Dialog } from '../../../shared/ui';
import type { DrawPlan } from '../model/types';
import { useRoomPrint } from '../model/useRoomPrint';
import { PrintPaper } from './PrintPaper';
import { PrintSide } from './PrintSide';
import './roomPrint.css';

export default function RoomPrintDialog({ draw, start, onClose }: { draw: DrawPlan; start?: string; onClose(): void }) {
  const m = useRoomPrint(draw, start);
  const off = !!m.why || m.busy;
  return (
    <Dialog
      size="full"
      title="Εκτύπωση θαλάμων"
      onClose={onClose}
      dirty={false}
      footer={
        <>
          <Button variant="outline" disabled={off} data-tip={m.why || undefined} onClick={() => void m.run('xlsx')}>
            Excel
          </Button>
          <Button variant="outline" disabled={off} data-tip={m.why || undefined} onClick={() => void m.run('pdf')}>
            PDF
          </Button>
          <Button disabled={off} data-tip={m.why || undefined} onClick={() => void m.run('print')}>
            Εκτύπωση
          </Button>
        </>
      }
    >
      <div className="rprint">
        <PrintSide m={m} />
        <PrintPaper {...m.preview} />
      </div>
    </Dialog>
  );
}
