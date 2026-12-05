// An on/off switch with a word beside it («Ενεργή» / «Κλειστή»).
// Purpose: `Switch`, a styled checkbox with `role="switch"` for a setting that saves at once (rule R14).
// Does NOT: save anything or ask a question; the page passes `onChange`.
// Owner layer: renderer/shared/ui. Why: the rows of the setup show a switch with the state in words (UX v2 step 4).
// Covering test: test/ux-setting-row.test.ts.
import type { ReactNode } from 'react';

/** Props of `Switch`. */
export interface SwitchBoxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** The name read out: «Ενεργή: Θαλαμοφύλακας». */
  label: string;
  /** The word beside the switch: what the state is now. */
  children?: ReactNode;
  tip?: string;
  disabled?: boolean;
}

/** `<label class="ui-switchrow">`: the switch and the word of its state. */
export function Switch({ checked, onChange, label, children, tip, disabled }: SwitchBoxProps) {
  return (
    <label className="ui-switchrow" data-tip={tip}>
      <input
        type="checkbox"
        className="ui-switch"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      {children ? <span className="ui-switchrow__text">{children}</span> : null}
    </label>
  );
}
