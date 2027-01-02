// The drawings of the chosen sketches as PNG, one after the other.
//
// Purpose: `sketchPictures` = a function that adds the pictures to a job.
// Does NOT: draw the SVG (the tab's `draw`) or place it (main/excelCamp.ts).
// Owner layer: renderer/features/camp-print. Why: the box comes from the same measures that main lays the sheet with.
// Covering test: test/camp-print-window.test.ts.
import { campSpace, paperSketches, tableFor, type CampPaper } from '../../../../core/camp/paper';
import { campLayout } from '../../../../core/camp/paperLayout';
import type { CampPlan } from '../../../../core/camp/types';
import type { AppState } from '../../../../core/model/state';
import { pngKeeper } from '../../../shared/lib/planSvg/keeper';
import type { DrawSketch } from './types';

/** A drawing that cannot be made is left out (the table is printed alone, and main warns). */
export function sketchPictures(draw: DrawSketch, plans: readonly CampPlan[]) {
  const png = pngKeeper();
  return async (s: AppState, paper: CampPaper): Promise<CampPaper> => {
    const pics: CampPaper['pics'] = [];
    for (const plan of paperSketches(plans, paper.plans)) {
      const { box } = campLayout(tableFor(s, paper, plan, plans), campSpace(s));
      // why the choice in the key: «plain» and the others are two drawings of one sketch
      const pic = await png(plan.id + paper.show, draw(plan, box, paper.show), box);
      if (pic) pics.push({ plan: plan.id, png: pic });
    }
    return { ...paper, pics };
  };
}
