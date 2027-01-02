// What the window needs from the tab.
//
// Purpose: `DrawSketch` = the SVG text of a sketch for a box in points (widgets/camp draws it).
// Does NOT: hold code.
// Owner layer: renderer/features/camp-print. Covering test: test/camp-print-window.test.ts.
import type { CampShow } from '../../../../core/camp/paper';
import type { CampPlan } from '../../../../core/camp/types';

export type DrawSketch = (plan: CampPlan, box: { w: number; h: number }, show: CampShow) => string;
