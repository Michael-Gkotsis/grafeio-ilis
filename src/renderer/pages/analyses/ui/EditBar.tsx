// The top row of the editor: «‹ Ερωτήσεις» and the switch «Με λόγια / Λίστα δεδομένων».
//
// Purpose: `EditBar` goes back to the gallery, and chooses how the question is edited: as a sentence or as the list of
//   data. Both edit the SAME question, so the user moves between them at any time and saves the same analysis.
// Does NOT: change the question or run it.
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-screen.test.ts.
import { Button, Segmented } from '../../../shared/ui';
import type { AnalysisModel, How } from '../model/useAnalysis';

const HOWS: { value: How; label: string }[] = [
  { value: 'words', label: 'Με λόγια' },
  { value: 'list', label: 'Λίστα δεδομένων' },
];

/** The row above the question. */
export function EditBar({ m }: { m: AnalysisModel }) {
  return (
    <div className="an__bar">
      <Button variant="ghost" size="sm" onClick={m.fresh}>
        ‹ Ερωτήσεις
      </Button>
      <Segmented small label="Πώς γράφεις την ερώτηση" value={m.how} onChange={m.setHow} items={HOWS} />
    </div>
  );
}
