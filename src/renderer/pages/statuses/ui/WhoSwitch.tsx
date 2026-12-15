// The switch «Στρατιώτες / Στελέχη / Όλοι» at the top right of a status page.
// Purpose: `WhoSwitch` sets the route param `stWho` (missing = soldiers, the page as it always was).
// Does NOT: read data or decide what a view shows (ui/WhoBody.tsx does).
// Owner layer: renderer/pages/statuses. Why: @decision Michael 15/12 (PA.2, mockups B1, B2, B5): the cadre are one press
//   away on the pages Ιατρικά, Ποινές, Άδειες and Κινήσεις; the choice stays while the app is open (a route param, nothing saved).
// Covering test: test/pa2-who-screen.test.ts.
import { Strip } from '../../../shared/ui';
import { WHO_CHOICES, type StatusWho } from '../model/whoView';

/** Props of `WhoSwitch`. */
export interface WhoSwitchProps {
  who: StatusWho;
  /** Called with the new view; the page writes the route param (`undefined` for the soldiers). */
  onPick: (who: StatusWho) => void;
}

/** A pressed-button group, the same look as the one of «Δύναμη». */
export function WhoSwitch({ who, onPick }: WhoSwitchProps) {
  return (
    <Strip className="stwho__seg" role="group" aria-label="Ποιοι">
      {WHO_CHOICES.map(([id, label]) => (
        <button key={id} type="button" className="stwho__segbtn" aria-pressed={who === id} onClick={() => onPick(id)}>
          {label}
        </button>
      ))}
    </Strip>
  );
}
