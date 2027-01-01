// Where the letter of a lying rack goes: under it, or above it.
//
// Purpose: `labelAbove(plan, item, deep)`, for the screen (ui/plan/rackPic.tsx) and for the paper (paperSvg.ts).
// Does NOT: draw, or know the size of the letters (`deep` = their height in the cm of the plan).
// Owner layer: renderer/pages/weapons (pure). Why: near the edge of a cage the line of the cage crossed the letter.
// Covering test: test/armory-print-window.test.ts.
import type { RackItem, WeaponPlan } from '../../../../../core/model/weaponPlan';

/** The edge of `a`, or `a` itself when it does not hold the whole band, goes through the band [top, top + deep). */
const inWay = (a: RackItem, item: RackItem, top: number, deep: number): boolean => {
  const meets = a.x < item.x + item.w && a.x + a.w > item.x && a.y < top + deep && a.y + a.h > top;
  const holds = a.y <= top && a.y + a.h >= top + deep;
  return meets && !(a.k === 'cage' && holds);
};

/** True = above the rack: the band under it leaves the room, or something is there and the band above is free. */
export function labelAbove(plan: WeaponPlan, item: RackItem, deep: number): boolean {
  const under = item.y + item.h;
  if (under + deep > plan.h) return true;
  const taken = (top: number) => plan.items.some((a) => a !== item && a.id !== item.id && inWay(a, item, top, deep));
  return taken(under) && item.y >= deep && !taken(item.y - deep);
}
