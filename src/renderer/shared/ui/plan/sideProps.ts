// What the right column of the editor is given.
//
// Purpose: `SidePanelProps`, shared by SidePanel.tsx and SketchSide.tsx.
// Does NOT: draw anything.
// Owner layer: renderer/shared/ui. Why: its own file, so the two columns do not import each other.
// Covering test: test/plan-editor.test.ts, test/plan-sketch.test.ts.
import type { ReactNode } from 'react';
import type { PieceDef, PlanItem } from '../../../../core/plan/types';
import type { PlanLook } from './shapes';
import type { EditorActions } from './useEditorActions';

/** Props of `SidePanel`. */
export interface SidePanelProps<I extends PlanItem> {
  item: I | undefined;
  defs: readonly PieceDef[];
  look?: Readonly<Record<string, PlanLook>>;
  name: string;
  actions: EditorActions<I>;
  panel?: (item: I) => ReactNode;
  /** The page's fields above the size fields (a number, a kind). */
  lead?: (item: I) => ReactNode;
  /** The page's fields below the size fields. */
  fields?: (item: I) => ReactNode;
  empty?: ReactNode;
  /** The label of the name field of a sketch piece (default «Όνομα»). */
  nameLabel?: (item: I) => string;
  /** A sketch: no sizes and no row of copies (SketchSide.tsx). */
  sketch?: boolean;
  /** The chosen point of the selected line. */
  point?: number | null;
}
