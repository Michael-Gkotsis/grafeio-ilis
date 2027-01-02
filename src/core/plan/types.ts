// The shape of a floor plan (κάτοψη): a room in cm with pieces inside it.
//
// Purpose: `PlanItem` = one piece, `Plan` = one room, `PieceDef` = a row of the list of pieces a page gives to the
//   drawing tool (renderer/shared/ui/plan).
// Does NOT: know what a piece means (beds and lockers: core/model/roomPlan.ts), hold logic (geometry.ts, edit.ts) or import
//   anything, so `AppState` can name it with no import cycle.
// Owner layer: core/plan (pure).
// Why: the θάλαμοι and the weapon racks use ONE drawing tool, each with its own list of pieces.
// @decision Michael 1/1/2027: he draws the plan himself; everything on one plan is in cm.
// Covering test: test/plan-geometry.test.ts, test/plan-lines.test.ts.

/** The turn of a piece. 0 = its start (the head of a bed, the first door of a locker) is at the left, then clockwise. */
export type Turn = 0 | 90 | 180 | 270;

/**
 * One piece. `x`, `y` = its top left corner in the room and `w`, `h` = its size there, all in whole cm AFTER the turn (a
 * bed of 200 x 90 turned by 90 has w 90, h 200). `k` = the id of its {@link PieceDef}; an unknown `k` is kept and drawn
 * as a plain box. `no` = the number people read (text: «3», «12Β»). `label` = the name of a plain piece («Τραπέζι»).
 * A piece of a wall (door, window) lies along the inner side of its wall: `r` 0 = top, 90 = right, 180 = bottom, 270 = left.
 */
export interface PlanItem {
  id: string;
  k: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Missing = 0. */
  r?: Exclude<Turn, 0>;
  no?: string;
  label?: string;
  /**
   * The points of a line, from (`x`, `y`). The box `x`, `y`, `w`, `h` is always the tight box of the points, so `w` or
   * `h` is 0 for a straight line and a move changes only `x` and `y` (lines.ts).
   */
  pts?: [number, number][];
  /** A line whose last point joins the first. Missing = open. */
  closed?: boolean;
}

/** One room: inner width and depth in cm, and its pieces in drawing order. */
export interface Plan<I extends PlanItem = PlanItem> {
  id: string;
  name: string;
  w: number;
  h: number;
  items: I[];
}

/** A row of the list of pieces. `w` x `h` = the size of a new piece with no turn, in cm. */
export interface PieceDef {
  k: string;
  /** Greek name as the list shows it («Κουκέτα (2)»). */
  name: string;
  w: number;
  h: number;
  /** Lies on a wall and never stands free (door, window). Such a piece may share its place with other pieces. */
  wall?: true;
  /**
   * A thin straight inner wall that stands free in the room; only its length changes. Its `k` must be `PART_KIND`
   * (geometry.ts), which is how the drawing knows it.
   */
  part?: true;
  /** A marked area of the floor (a cage): drawn under all pieces, which lie wholly in it or wholly out of it. */
  area?: true;
  /** The user gives it a name when it is placed («Κάτι άλλο…»). */
  named?: true;
  /**
   * Never clashes with another piece, takes nothing with it and nothing takes it along. It stays inside the plan and
   * sticks to no wall or edge, only to the 10 cm grid.
   */
  loose?: true;
  /** A round mark that looks the same however it is turned: no «Στρίψε 90°», no corners, a ring when selected. */
  round?: true;
  /** A line with points (`PlanItem.pts`); it does not turn and does not resize by its box. Used with `loose`. */
  line?: true;
  /** A line that never closes, so the editor offers no «Κλειστή». */
  open?: true;
  /** Draw order of loose pieces, low first. Missing = 0; the same layer keeps the order of the list. */
  layer?: number;
}
