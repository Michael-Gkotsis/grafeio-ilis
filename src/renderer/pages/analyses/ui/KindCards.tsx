// The six large cards of the start page: «Πόσοι είναι…», «Πόσες φορές…», «Πόσες μέρες…», «Μοιράζονται ίσια;», «Πότε…», «Ποιοι…».
//
// Purpose: `KindCards` draws a card for each kind of `KINDS`; a press starts the steps with the question of that kind.
// Does NOT: build the question (model/kinds.ts) or open the page (useStarts.ts).
// Owner layer: renderer/pages/analyses. Why: mockup b1; the card is a block button (no grid child inside a button: Chromium 108).
// Covering test: test/analyses-screen.test.ts.
import { KINDS, type AskKind } from '../model/kinds';

/** The cards. */
export function KindCards({ onPick }: { onPick: (k: AskKind) => void }) {
  return (
    <div className="an__kinds6">
      {KINDS.map((k) => (
        <button key={k.id} type="button" className="an__kind6" data-kind={k.id} onClick={() => onPick(k.id)}>
          <span className="an__kind6-mark" aria-hidden="true">
            {k.mark}
          </span>
          <b className="an__kind6-title">{k.title}</b>
          <span className="an__kind6-ex">{k.example}</span>
        </button>
      ))}
    </div>
  );
}
