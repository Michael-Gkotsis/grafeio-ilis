// The props the panels of the mapping screen share.
//
// Purpose: `PanelProps` (the model, the choices and the setters) used by the column panel, the row panel and the words step.
// Does NOT: hold any state or markup.
// Owner layer: renderer/features/tpl-map.
// Why: ported from main (#349–#351); three components take the same five props.
// Covering test: test/tpl-map-screen.test.ts.
import type { Choices, ColChoice, ModelRes, TplCreate } from '../../../../core/excel-in/tplMap';

/** A row choice: a ΗΚΑΙ row, or «leave it as it is». */
export type RowPick = { k: 'row'; key: string } | { k: 'ignore' };

/** The model, the choices so far, the things made with «Δημιουργία», and the setters (`null` = back to the engine's answer). */
export interface PanelProps {
  model: ModelRes;
  ch: Choices;
  creates: Record<string, TplCreate>;
  setCol: (c: number, x: ColChoice | null) => void;
  setCreate: (k: string, x: TplCreate | null) => void;
}
