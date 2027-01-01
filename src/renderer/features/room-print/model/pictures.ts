// The drawings of the chosen κατόψεις as PNG, one after the other.
//
// Purpose: `pictureMaker` = a function that draws the pictures of one 'plan' job and keeps them until the plan changes.
// Does NOT: draw the SVG (the page's `draw`) or place it (main/excelRooms.ts).
// Owner layer: renderer/features/room-print. Why: one at a time, so a PC with 2 GB of RAM holds one canvas.
// Covering test: test/room-print-window.test.ts.
import type { AppState } from '../../../../core/model/state';
import { paperPlans, planLines, type RoomPaper } from '../../../../core/rooms/paper';
import { planSheet } from '../../../../core/rooms/paperLayout';
import { pngKeeper } from '../../../shared/lib/planSvg/keeper';
import type { DrawPlan } from './types';

/** The pictures of `paper` from the state; a drawing that cannot be made is left out (the list is printed alone). */
export function pictureMaker(draw: DrawPlan) {
  const png = pngKeeper();
  return async (s: AppState, paper: RoomPaper): Promise<RoomPaper> => {
    if (paper.what !== 'plan') return paper;
    const names = paper.names !== false;
    const pics: NonNullable<RoomPaper['pics']> = [];
    for (const plan of paperPlans(s, paper.rooms)) {
      const { box } = planSheet(paper.list === false ? null : planLines(s, plan, names).length);
      const pic = await png(plan.id, draw(s, plan, names, box), box);
      if (pic) pics.push({ plan: plan.id, png: pic });
    }
    return { ...paper, pics };
  };
}
export type PictureMaker = ReturnType<typeof pictureMaker>;
