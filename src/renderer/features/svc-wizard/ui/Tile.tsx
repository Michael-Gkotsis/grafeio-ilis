// A large choice of the wizard «Οδηγός υπηρεσιών»: a title, one line of help and an optional tag.
//
// Purpose: `Tile` (a button with `aria-pressed`) for the stage «Σετ» and the choice of the form.
// Does NOT: hold the choice (the stage does).
// Owner layer: renderer/features/svc-wizard. Why: PB.3a; a feature may not import the tile of another feature, so a small copy.
// Covering test: test/pb3-svc-wizard-ui.test.ts.
import type { ReactNode } from 'react';

/** Props of `Tile`. */
export interface TileProps {
  title: string;
  help?: ReactNode;
  tag?: string;
  on: boolean;
  onPick: () => void;
}

/** One choice. */
export function Tile({ title, help, tag, on, onPick }: TileProps) {
  return (
    <button type="button" className="sw-tile" aria-pressed={on} onClick={onPick}>
      <b>{title}</b>
      {help && <span className="sw-tile__help">{help}</span>}
      {tag && <span className="sw-tile__tag">{tag}</span>}
    </button>
  );
}
