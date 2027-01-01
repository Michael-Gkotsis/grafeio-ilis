// The shape of the drawing of the camp («Στρατόπεδο»): plans with pieces, lines and places of duty.
//
// Purpose: `CampFile` = what the locked file holds once opened; `CampPlan` = one sketch; `CampItem` = one piece, line or
//   place; `CampLink` = the duty a place belongs to.
// Does NOT: hold logic (readCamp.ts), encrypt (main/features/camp/seal.ts) or live in `AppState`: the drawing is a file of
//   its own.
// Owner layer: core/camp (pure).
// Why: the drawing tool (core/plan) and the file of the camp share one shape; all fields here are additive.
// @decision Michael 1/1/2027: the sketch of the camp opens only with a code.
// Covering test: test/camp-file.test.ts.
import type { PlanItem } from '../plan/types';

/** The duty of a place: a service of soldiers (with the seats of it, or all) or a duty of cadre. `name` = its name when linked. */
export type CampLink =
  | { t: 'svc'; id: string; seats?: string[]; name: string }
  | { t: 'cadre'; id: string; name: string };

/** One piece of the sketch. A link with a `t` this version does not know is kept as it came: skip it when reading. */
export interface CampItem extends PlanItem {
  links?: CampLink[];
  /** Phone of the place, free text. */
  phone?: string;
  note?: string;
}

/** One sketch: width and height in cm and its pieces in drawing order. */
export interface CampPlan {
  id: string;
  name: string;
  w: number;
  h: number;
  items: CampItem[];
}

/** The content of the locked file. */
export interface CampFile {
  v: 1;
  plans: CampPlan[];
}
