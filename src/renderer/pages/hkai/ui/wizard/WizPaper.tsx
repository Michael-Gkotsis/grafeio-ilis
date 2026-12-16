// The paper on the right of the «Οδηγός ΗΚΑΙ»: the real preview of the day (the same file the export writes).
//
// Purpose: `WizPaper` shows `RealPreview` of the form `hkai` for `date`, the front page, the back page (step 4) or both
//   as tabs (step 5), and reports the warnings of the file to the dialog (`onLoad`) for the check box.
// Does NOT: write a file or mark the day as made: `RealPreview` only asks main for pages.
// Owner layer: renderer/pages/hkai. Why: PB.2a (mockups A11-A15: «Το χαρτί σου» at the right).
// Covering test: test/pb2-hk-wizard-ui.test.ts.
import type { FormPv } from '../../../../../shared/api';
import { RealPreview } from '../../../../widgets/real-preview';
import { useStore } from '../../../../shared/model';

/** Props of `WizPaper`. */
export interface WizPaperProps {
  date: string;
  headId?: string;
  sheet?: number;
  onLoad: (pv: FormPv) => void;
}

/** The pane. It makes the file again after each change of the state (`watch`). */
export function WizPaper({ date, headId, sheet, onLoad }: WizPaperProps) {
  const { state } = useStore();
  return (
    <div className="hkwiz__paper">
      <RealPreview req={{ kind: 'hkai', date, headId }} watch={state} sheet={sheet} onLoad={onLoad} />
    </div>
  );
}
