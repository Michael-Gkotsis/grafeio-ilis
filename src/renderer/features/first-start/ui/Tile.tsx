// A large choice of the wizard: a title, one line of help and an optional tag.
//
// Purpose: `Tile` (a button with `aria-pressed`), used by steps 1, 2, 3, 5 and 6 of «Πρώτο άνοιγμα».
// Does NOT: hold the choice (the step does).
// Owner layer: renderer/features/first-start. Why: PB.1a; the same tile in five steps.
// Covering test: test/pb1-first-start-ui.test.ts.
import type { ReactNode } from 'react';

/** Props of `Tile`. */
export interface TileProps {
  title: string;
  help?: ReactNode;
  tag?: string;
  /** A small mark in the corner, e.g. «νέο». */
  badge?: string;
  on: boolean;
  onPick: () => void;
}

/** One choice. */
export function Tile({ title, help, tag, badge, on, onPick }: TileProps) {
  return (
    <button type="button" className="fs-tile" aria-pressed={on} onClick={onPick}>
      <b>{title}</b>
      {help && <span className="fs-tile__help">{help}</span>}
      {tag && <span className="fs-tile__tag">{tag}</span>}
      {badge && <span className="fs-tile__badge">{badge}</span>}
    </button>
  );
}
