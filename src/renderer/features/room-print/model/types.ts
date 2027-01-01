// What the window needs from the page: the drawing of one κάτοψη (the page knows the pieces, the feature may not).
//
// Purpose: `DrawPlan` = the SVG text of a plan for a box in points.
// Does NOT: hold code.
// Owner layer: renderer/features/room-print. Covering test: test/room-print-window.test.ts.
import type { RoomPlan } from '../../../../core/model/roomPlan';
import type { AppState } from '../../../../core/model/state';

export type DrawPlan = (s: AppState, plan: RoomPlan, names: boolean, box: { w: number; h: number }) => string;
