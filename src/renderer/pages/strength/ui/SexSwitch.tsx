// The choice «Όλοι / Άνδρες / Γυναίκες» of the cadre views, from `Cadre.sex` (PR 2.35).
// Purpose: `SexSwitch`; the screen shows it only when some active member has the field.
// Does NOT: guess anybody's sex (a member with no value is in «Όλοι» only) or filter (model/cadreStrength.ts does).
// Owner layer: renderer/pages/strength. Why: @decision Michael 15/12 (PA.3): the field is optional and never guessed.
// Covering test: test/screens-strength-who.test.ts.
import { Strip } from '../../../shared/ui';

const CHOICES: ['' | 'Α' | 'Θ', string][] = [
  ['', 'Όλοι'],
  ['Α', 'Άνδρες'],
  ['Θ', 'Γυναίκες'],
];

/** The words of a choice for the line «Φίλτρο: …». */
export const sexWord = (sex: '' | 'Α' | 'Θ'): string => CHOICES.find(([k]) => k === sex)?.[1] || '';

/** Props of `SexSwitch`. */
export interface SexSwitchProps {
  sex: '' | 'Α' | 'Θ';
  onPick: (sex: '' | 'Α' | 'Θ') => void;
}

/** Three pressed-button choices, the same look as the platoon strip. */
export function SexSwitch({ sex, onPick }: SexSwitchProps) {
  return (
    <Strip className="strength__seg" role="group" aria-label="Φύλο">
      {CHOICES.map(([k, label]) => (
        <button
          key={k || 'all'}
          type="button"
          className="strength__segbtn"
          aria-pressed={sex === k}
          onClick={() => onPick(k)}
        >
          {label}
        </button>
      ))}
    </Strip>
  );
}
