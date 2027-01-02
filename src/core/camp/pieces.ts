// The pieces of the sketch of the camp.
//
// Purpose: `CAMP_PIECES` = the list the drawing tool offers, `CAMP_SIZE` = the sketch in drawing units, `isPlace`, `spotOf`
//   (where the mark of a place stands).
// Does NOT: draw a piece (renderer/widgets/camp) or read a stored drawing (readCamp.ts).
// Owner layer: core/camp (pure).
// Why: the camp is a sketch with no metres, so the units mean nothing outside the drawing and every piece is loose: a
//   road goes over a yard and a place stands on a building. The stored drawing holds the kinds `k`: never change one.
// Covering test: test/camp-links.test.ts.
import { pointsOf } from '../plan/lines';
import type { PieceDef, PlanItem } from '../plan/types';

/** Width and height of the sketch in drawing units; 3:2 fits the space beside the panel at 1024×768. */
export const CAMP_SIZE = { w: 2400, h: 1600 } as const;

/** The kind of a duty place. */
export const PLACE = 'place';

/** The pieces in the order of the palette. Layers: yards, trees, roads, fences, buildings, gates, routes, words, places. */
export const CAMP_PIECES: readonly PieceDef[] = [
  { k: 'fence', name: 'Περίφραξη', w: 300, h: 0, loose: true, line: true, layer: 3 },
  { k: 'road', name: 'Δρόμος', w: 300, h: 0, loose: true, line: true, open: true, layer: 2 },
  { k: 'building', name: 'Κτίριο', w: 260, h: 120, loose: true, named: true, layer: 4 },
  { k: 'yard', name: 'Χώρος', w: 300, h: 200, loose: true, named: true, layer: 0 },
  { k: 'trees', name: 'Δέντρα', w: 160, h: 120, loose: true, layer: 1 },
  { k: 'gate', name: 'Πύλη', w: 100, h: 40, loose: true, layer: 5 },
  { k: PLACE, name: 'Θέση υπηρεσίας', w: 40, h: 40, loose: true, named: true, round: true, layer: 8 },
  { k: 'route', name: 'Διαδρομή', w: 300, h: 0, loose: true, line: true, layer: 6 },
  { k: 'text', name: 'Κείμενο', w: 200, h: 50, loose: true, named: true, layer: 7 },
  { k: 'north', name: 'Βορράς', w: 80, h: 80, loose: true, layer: 7 },
];

/** True for a piece that can have services: a duty place or a patrol route. */
export const isPlace = (item: PlanItem): boolean => item.k === PLACE || item.k === 'route';

/** Where the mark of a place stands: the middle of a point, or half way along a patrol route. */
export function spotOf(item: PlanItem): { x: number; y: number } {
  const pts = item.pts ? pointsOf(item) : [];
  if (pts.length < 2) return { x: item.x + item.w / 2, y: item.y + item.h / 2 };
  const ends = item.closed ? [...pts.slice(1), pts[0]!] : pts.slice(1);
  const sides = ends.map((to, i) => ({ from: pts[i]!, to, len: Math.hypot(to[0] - pts[i]![0], to[1] - pts[i]![1]) }));
  let left = sides.reduce((sum, s) => sum + s.len, 0) / 2;
  for (const { from, to, len } of sides) {
    if (left <= len && len > 0) {
      const part = left / len;
      return { x: from[0] + (to[0] - from[0]) * part, y: from[1] + (to[1] - from[1]) * part };
    }
    left -= len;
  }
  return { x: pts[0]![0], y: pts[0]![1] };
}
