// The lines after «Πάρε…»: one coloured line for each package or answer, and the hint for USB and file (L2.8, mockup 8).
// Purpose: `TakeLines`, drawn from `lineWords` (core/org/takeWords.ts): the tone picks the colour, the words come from core.
// Does NOT: make words, call the api or drop a line: every file the take read has a line.
// Owner layer: renderer/pages/exchange. Covering test: test/levels-exchange-cells.test.ts.
import { lineWords } from '../../../../core/org';
import type { TakeLine } from '../../../../shared/ipc/org';
import { Button } from '../../../shared/ui';

/** The lines of the last take; `hint` = the info line that tells the company to press «Στείλε…»; `onClose` hides the box. */
export function TakeLines({ lines, hint, onClose }: { lines: TakeLine[]; hint: string | null; onClose: () => void }) {
  const shown = [...lines.map((l) => lineWords(l)), ...(hint ? [{ text: hint, tone: 'info' as const }] : [])];
  return (
    <div className="ex-take" role="status">
      {shown.map((l) => (
        <p key={l.tone + l.text} className={'ex-take__line ex-take__line--' + l.tone}>
          {l.text}
        </p>
      ))}
      <Button size="sm" variant="ghost" onClick={onClose}>
        Κλείσε
      </Button>
    </div>
  );
}
