// The switch «Στρατιώτες / Στελέχη / Όλοι» at the top of «Δύναμη».
// Purpose: `WhoSwitch` and its three words (`WHO_VIEWS`); it sets the route param `svWho`.
// Does NOT: read data or decide what a view shows (StrengthScreen does).
// Owner layer: renderer/pages/strength. Why: @decision Michael 15/12 (PA.3, B10): the page keeps its soldiers view as it
//   always was; the cadre is one press away and the choice stays while the app is open (a route param, nothing saved).
// Covering test: test/screens-strength-who.test.ts.
import { Strip } from '../../../shared/ui';
import type { StrengthWho } from '../model/useCadreStrength';

/** The three views in the order of the switch. */
export const WHO_VIEWS: [StrengthWho, string][] = [
  ['soldiers', 'Στρατιώτες'],
  ['cadre', 'Στελέχη'],
  ['all', 'Όλοι'],
];

/** Props of `WhoSwitch`. */
export interface WhoSwitchProps {
  who: StrengthWho;
  /** Called with the new view; the screen writes the route param (`undefined` for the soldiers, the default). */
  onPick: (who: StrengthWho) => void;
}

/** A pressed-button group, the same look as the platoon strip. */
export function WhoSwitch({ who, onPick }: WhoSwitchProps) {
  return (
    <Strip className="strength__seg strength__who" role="group" aria-label="Ποιοι">
      {WHO_VIEWS.map(([id, label]) => (
        <button
          key={id}
          type="button"
          className="strength__segbtn"
          aria-pressed={who === id}
          onClick={() => onPick(id)}
        >
          {label}
        </button>
      ))}
    </Strip>
  );
}
