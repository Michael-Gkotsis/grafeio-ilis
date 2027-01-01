// Public API of the floor plan tool (`shared/ui/plan`): the drawing and the editor of a room.
//
// Purpose: one import path for the pages that draw a plan (θάλαμοι, later the weapon racks).
// Does NOT: get re-exported from shared/ui/index.ts, so that only the lazy pages that draw carry it.
// Owner layer: renderer/shared/ui/plan. Covering test: test/plan-editor.test.ts.
export { Marks, type MarksProps } from './Marks';
export { PanelField } from './fields';
export { metres, parseMetres } from './metres';
export { pieceName, piecePlace } from './names';
export { PlanEditor, type PlanEditorProps } from './PlanEditor';
export { PAD, PAD_RULER, PlanView, type PlanViewProps } from './PlanView';
export { linePath, type PlanLook, type RenderItem } from './shapes';
export { useScale } from './Stage';
export { UNDO_MAX, usePlanDraft, type PlanDraft } from './usePlanDraft';
