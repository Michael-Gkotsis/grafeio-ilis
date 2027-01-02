// An invented camp for the browser mode and the benches (`?camp` in the address; the code is 123456).
//
// Purpose: `campSample` = one drawing with a fence, roads, buildings, trees and places linked to the sample services.
// Does NOT: describe a real place, and is never part of the real app.
// Owner layer: renderer/shared/api. Why: the tab and the drawing can be looked at without drawing first.
// Covering test: test/camp-screen.test.ts.
import { CAMP_SIZE, PLACE } from '../../../core/camp/pieces';
import type { CampItem, CampLink, CampPlan } from '../../../core/camp/types';
import { withPoints, type Point } from '../../../core/plan/lines';

// The numbers below are those of a sheet of 770 x 510; the drawing is about 3.1 times as large.
const s = (v: number) => Math.round((v * 3.1) / 10) * 10;
const at = (pts: readonly Point[]): Point[] => pts.map(([x, y]) => [s(x), s(y)]);

const line = (id: string, k: string, pts: readonly Point[], extra: Partial<CampItem> = {}): CampItem =>
  withPoints<CampItem>({ id, k, x: 0, y: 0, w: 0, h: 0, ...extra }, at(pts));

const box = (id: string, k: string, [x, y, w, h]: readonly number[], label?: string): CampItem => ({
  id,
  k,
  x: s(x!),
  y: s(y!),
  w: s(w!),
  h: s(h!),
  ...(label && { label }),
});

const place = (
  id: string,
  [x, y]: Point,
  label: string,
  links: CampLink[],
  extra: Partial<CampItem> = {},
): CampItem => ({
  id,
  k: PLACE,
  x: s(x) - 20,
  y: s(y) - 20,
  w: 40,
  h: 40,
  label,
  links,
  ...extra,
});

const svc = (id: string, name: string, seats?: string[]): CampLink => ({ t: 'svc', id, name, ...(seats && { seats }) });

const FENCE: Point[] = [
  [34, 92],
  [290, 24],
  [640, 40],
  [744, 138],
  [736, 392],
  [606, 470],
  [196, 484],
  [44, 404],
];
const ROAD: Point[] = [
  [402, 478],
  [402, 300],
  [250, 300],
  [196, 250],
  [196, 150],
  [330, 112],
  [560, 120],
  [628, 190],
  [628, 330],
  [540, 386],
  [402, 386],
];
// why the ends meet at the top: the mark of a route is half way along it, so it stands at the bottom, clear of trees
const PATROL: Point[] = [
  [214, 72],
  [62, 112],
  [72, 388],
  [206, 458],
  [376, 454],
  [430, 452],
  [590, 446],
  [706, 378],
  [712, 150],
  [630, 66],
  [300, 50],
  [224, 70],
];

const BUILDINGS: readonly (readonly [string, readonly number[], string?])[] = [
  ['hq', [229, 172, 132, 44], 'Διοικητήριο'],
  ['ra', [452, 172, 116, 40], 'Θάλαμοι Α'],
  ['rb', [452, 234, 116, 40], 'Θάλαμοι Β'],
  ['kit', [448, 318, 108, 40], 'Μαγειρεία'],
  ['mot', [232, 338, 92, 46], 'Όρχος'],
  ['sto', [76, 196, 108, 58], 'Αποθήκες'],
  ['arm', [660, 166, 52, 148], 'Οπλαποθήκη'],
  ['hut', [424, 416, 42, 24]],
];

/** The sample drawing. */
export function campSample(): CampPlan[] {
  const items: CampItem[] = [
    box('yard', 'yard', [268, 236, 104, 52], 'Πλατεία'),
    box('court', 'yard', [418, 62, 112, 44], 'Γήπεδο'),
    ...[
      [80, 315],
      [292, 52],
      [550, 52],
      [640, 320],
    ].map(([x, y], i) => box('tree' + i, 'trees', [x!, y!, 48, 44])),
    line('road', 'road', ROAD),
    line('road2', 'road', [
      [402, 300],
      [402, 120],
    ]),
    line('fence', 'fence', FENCE, { closed: true }),
    ...BUILDINGS.map(([id, at4, name]) => box(id, 'building', at4, name)),
    box('gate', 'gate', [388, 470, 28, 14]),
    box('north', 'north', [30, 20, 24, 30]),
    place('p1', [396, 470], 'Πύλη', [svc('sk', 'Σκοποί', ['sk3a', 'sk3b'])], { phone: '210' }),
    place('p2', [60, 114], 'Σκοπιά 1', [svc('sk', 'Σκοποί', ['sk4a'])], {
      phone: '214',
      note: 'Ελέγχει και την πίσω πόρτα των αποθηκών κάθε αλλαγή.',
    }),
    place('p3', [716, 146], 'Σκοπιά 2', [svc('sk', 'Σκοποί', ['sk4b'])], { phone: '215' }),
    place('p4', [482, 223], 'Θαλαμοφύλακας', [svc('th', 'Θαλαμοφύλακες')]),
    place('p5', [686, 314], 'Οπλοφύλακας', [svc('op', 'Οπλοφύλακας')]),
    place('p6', [502, 360], 'Μαγειρεία', [svc('mg', 'Μαγειρεία')]),
    place('p7', [295, 172], 'Διοικητήριο', [svc('ly', 'Λ/Υ και Δ/Υ')]),
    line('route', 'route', PATROL, { label: 'Περίπολο', links: [svc('tae', 'ΤΑΕ')] }),
  ];
  return [{ id: 'camp-sample', name: 'Στρατόπεδο', ...CAMP_SIZE, items }];
}
