// A text field that writes only when you finish (Enter or leaving the field).
// Purpose: `Commit` makes one history entry for a whole word, not one per letter. Escape puts the old text back.
// Does NOT: save anything itself: `onCommit` gets the new text.
// Owner layer: renderer/entities/doc-head. Why: ported from main (screens/docHeads.ts); every setting here is saved at once.
// Covering test: test/screens-settings-guide.test.ts.
import { useEffect, useState, type InputHTMLAttributes } from 'react';

/** Props of `Commit`: the usual input props, except `value`/`onChange`. */
export interface CommitProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  value: string;
  onCommit: (v: string) => void;
}

/** The field. */
export function Commit({ value, onCommit, className = 'ui-input', ...rest }: CommitProps) {
  const [v, setV] = useState<string>(value);
  useEffect(() => setV(value), [value]);
  return (
    <input
      className={className}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v !== value && onCommit(v)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          setV(value);
          e.currentTarget.blur();
        }
      }}
      {...rest}
    />
  );
}
