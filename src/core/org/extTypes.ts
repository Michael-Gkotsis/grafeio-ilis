// The shapes of the unit seats that go down to an office below (L4.4, L5.6).
//
// Purpose: `ExtSeat` and `ExtPayload`, in a file of their own so `types.ts` (`ChildOffice.extDown`) can name them without an import cycle.
// Does NOT: build, read or count a row (extSeats.ts, extTree.ts).
// Owner layer: core/org (types only).
// Covering test: test/levels-ext-seats.test.ts.
import type { ISODate } from '../lib/dates';
import type { DutyKind } from '../model/duty';

/** One seat of the unit held by a soldier of the company that gets it. `pid` = the company's OWN soldier id. */
export interface ExtSeat {
  d: ISODate;
  pid: number;
  kind: DutyKind;
  /** The label for screens: «ΥΠΗΡΕΣΙΑ 5 1ος α · Μονάδα». */
  l: string;
  /** The hours of the seat, when it has some. */
  h?: string;
  /** An armed seat (`Post.armed`): the company's weapons show the man's weapon out for it (L4.5). */
  a?: true;
  /** The unit seat is the fixed «Δ/Υ» post (key 'dy', the same key in every office): papers write «ΔΥ» (L4.6). */
  dy?: true;
  /**
   * L5.6: the id of the office the man belongs to, set ONLY when that office is not the direct child the answer goes to (a
   * platoon under a company). The child does not count such a row: it keeps it and passes it down (extTree.ts `splitExt`).
   */
  o?: string;
  /**
   * L5.6: the id of the office whose seat it is, set by a middle office on the rows it passes down (the unit's seats for a
   * platoon arrive from the company). The platoon keeps it in its duty log (`SeatlessDuty.u`), so the unit's pool of that
   * platoon knows the entry is its own seat and does not count it twice.
   */
  u?: string;
}

/** The field of an answer (`Answer.ext`): the days it covers and every seat of the unit in them. */
export interface ExtPayload {
  from: ISODate;
  to: ISODate;
  rows: ExtSeat[];
}
