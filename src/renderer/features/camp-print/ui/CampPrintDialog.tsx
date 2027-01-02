// The window «Εκτύπωση στρατοπέδου»: the sketches and what shows at the left, the paper at the right.
//
// Purpose: `CampPrintDialog` = the left column in the shared print window, with «Εκτύπωση» as its only way out.
// Does NOT: hold state (model/useCampPrint.ts) or make any file (main does).
// Owner layer: renderer/features/camp-print. Why: a lazy chunk, loaded when «Εκτύπωση…» is pressed. No «Excel» and no
//   «PDF»: either would leave an unlocked copy of the locked drawing on the disk.
// Covering test: test/camp-print-window.test.ts.
import type { CampShow } from '../../../../core/camp/paper';
import type { CampPlan } from '../../../../core/camp/types';
import type { ISODate } from '../../../../core/lib/dates';
import { Segmented } from '../../../shared/ui';
import { PrintTicks, PrintWindow } from '../../../shared/ui/print';
import type { DrawSketch } from '../model/types';
import { useCampPrint } from '../model/useCampPrint';
import './campPrint.css';

const SHOW: { value: CampShow; label: string }[] = [
  { value: 'names', label: 'Με ονόματα' },
  { value: 'places', label: 'Χωρίς ονόματα' },
  { value: 'plain', label: 'Χωρίς θέσεις' },
];

export interface CampPrintProps {
  draw: DrawSketch;
  plans: readonly CampPlan[];
  /** The sketch on screen. */
  planId: string;
  /** The day on screen. */
  day: ISODate;
  onClose(): void;
}

export default function CampPrintDialog({ draw, plans, planId, day, onClose }: CampPrintProps) {
  const m = useCampPrint(draw, plans, planId, day);
  return (
    <PrintWindow
      title="Εκτύπωση στρατοπέδου"
      preview={m.preview}
      why={m.why}
      busy={m.busy}
      run={m.run}
      onClose={onClose}
      printOnly
    >
      <div className="campshow">
        <Segmented value={m.show} onChange={m.setShow} items={SHOW} label="Τι δείχνει" />
      </div>
      {plans.length > 1 && (
        <PrintTicks
          title="Σχέδιο"
          rows={plans.map((p) => ({ key: p.id, name: p.name }))}
          ticked={m.ticked}
          onPick={m.setTicked}
        />
      )}
    </PrintWindow>
  );
}
