// The number fields of the editor: metres of the room, cm of a piece.
//
// Purpose: a field keeps what the user types and gives it on Enter or on leaving. A value that is refused or is not a
//   number goes back to the old one.
// Does NOT: check limits (core/plan/edit.ts).
// Owner layer: renderer/shared/ui. Covering test: test/plan-editor.test.ts.
import type { FocusEvent, KeyboardEvent } from 'react';
import { metres, parseMetres } from './metres';

interface CommitProps {
  /** Shown text of the stored value. */
  shown: string;
  /** False = refused. */
  commit: (text: string) => boolean;
  label: string;
  className: string;
  name?: string;
}

// why: uncontrolled with the value as `key`, so a change from outside (undo, turn) shows at once.
function CommitInput({ shown, commit, label, className, name }: CommitProps) {
  const done = (el: HTMLInputElement) => {
    if (el.value.trim() !== shown && !commit(el.value.trim())) el.value = shown;
  };
  return (
    <input
      key={shown}
      className={className}
      defaultValue={shown}
      aria-label={label}
      data-plan-field={name}
      autoComplete="off"
      onBlur={(e: FocusEvent<HTMLInputElement>) => done(e.currentTarget)}
      onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') done(e.currentTarget);
      }}
    />
  );
}

/** «Πλάτος» or «Βάθος» in metres. */
export function MetresField({ label, cm, onCommit }: { label: string; cm: number; onCommit: (cm: number) => boolean }) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: CommitInput is the input
    <label className="planed__size">
      <span>{label}</span>
      <CommitInput
        shown={metres(cm)}
        label={label}
        className="ui-input planed__metres"
        commit={(text) => {
          const next = parseMetres(text);
          return next !== null && onCommit(next);
        }}
      />
    </label>
  );
}

/** A row of the side panel: a size in cm, or a name. */
export function PanelField({
  label,
  value,
  unit,
  onCommit,
  name,
}: {
  label: string;
  value: string;
  unit?: string;
  name?: string;
  onCommit: (text: string) => boolean;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: CommitInput is the input
    <label className="planed__field">
      <span className="field__label">{label}</span>
      <span className="planed__value">
        <CommitInput shown={value} commit={onCommit} label={label} className="ui-input" name={name} />
        {unit && <span className="planed__unit">{unit}</span>}
      </span>
    </label>
  );
}
