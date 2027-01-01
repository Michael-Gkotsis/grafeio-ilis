// The drawings of the chosen rooms as PNG, one after the other.
//
// Purpose: `roomPictures` = a function that adds the pictures to a 'room' job.
// Does NOT: draw the SVG (the page's `draw`) or place it (main/excelArmory.ts).
// Owner layer: renderer/features/armory-print. Covering test: test/armory-print-window.test.ts.
import { armoryNow, roomTable, type WeaponPaper } from '../../../../core/armory/paper';
import { roomSheet } from '../../../../core/armory/paperLayout';
import { nowHM } from '../../../../core/lib/dates';
import type { AppState } from '../../../../core/model/state';
import { pngKeeper } from '../../../shared/lib/planSvg/keeper';
import type { DrawRoom } from './types';

/** A drawing that cannot be made is left out (the table is printed alone). */
export function roomPictures(draw: DrawRoom) {
  const png = pngKeeper();
  return async (s: AppState, paper: WeaponPaper): Promise<WeaponPaper> => {
    if (paper.what !== 'room') return paper;
    const armory = armoryNow(s, paper.day, nowHM());
    const pics: NonNullable<WeaponPaper['pics']> = [];
    for (const plan of (s.weaponPlans ?? []).filter((p) => paper.keys.includes(p.id))) {
      // the racks and «ΣΥΝΟΛΟ»
      const { box } = roomSheet(roomTable(armory, plan).rows.length + 1);
      const pic = await png(plan.id, draw(plan, box), box);
      if (pic) pics.push({ plan: plan.id, png: pic });
    }
    return { ...paper, pics };
  };
}
