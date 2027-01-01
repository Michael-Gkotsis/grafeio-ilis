// The drawings of the chosen κατόψεις as PNG, one after the other.
//
// Purpose: `pictureMaker` = a function that draws the pictures of one 'plan' job and keeps them until the plan changes.
// Does NOT: draw the SVG (the page's `draw`) or place it (main/excelRooms.ts).
// Owner layer: renderer/features/room-print. Why: one at a time, so a PC with 2 GB of RAM holds one canvas.
// Covering test: test/room-print-window.test.ts.
import type { RoomPlan } from '../../../../core/model/roomPlan';
import type { AppState } from '../../../../core/model/state';
import { paperPlans, planLines, type RoomPaper } from '../../../../core/rooms/paper';
import { planSheet } from '../../../../core/rooms/paperLayout';
import { svgPng } from '../../../shared/lib/svgPng';
import type { DrawPlan } from './types';

/** 300 pixels for each inch of paper (1 unit of the drawing = 1 pt). */
const SCALE = 300 / 72;

/** The pictures of `paper` from the state; a drawing that cannot be made is left out (the list is printed alone). */
export function pictureMaker(draw: DrawPlan) {
  const kept = new Map<string, { plan: RoomPlan; svg: string; png: string }>();
  const one = async (s: AppState, plan: RoomPlan, paper: RoomPaper) => {
    const names = paper.names !== false;
    const lines = paper.list === false ? null : planLines(s, plan, names).length;
    const { box } = planSheet(lines);
    const svg = draw(s, plan, names, box);
    const old = kept.get(plan.id);
    if (old && old.svg === svg) return { plan: plan.id, png: old.png };
    const png = await svgPng(svg, box.w, box.h, SCALE);
    if (!png) return null;
    kept.set(plan.id, { plan, svg, png });
    return { plan: plan.id, png };
  };
  return async (s: AppState, paper: RoomPaper): Promise<RoomPaper> => {
    if (paper.what !== 'plan') return paper;
    const pics: NonNullable<RoomPaper['pics']> = [];
    for (const plan of paperPlans(s, paper.rooms)) {
      const pic = await one(s, plan, paper);
      if (pic) pics.push(pic);
    }
    return { ...paper, pics };
  };
}
export type PictureMaker = ReturnType<typeof pictureMaker>;
