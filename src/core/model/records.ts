// Records the sergeant keeps besides statuses: notes, weapon moves, duty-time fixes, seatless duties and requests.
//
// Purpose: the types `Note`, `WeaponMove`, `DutyFix`, `SeatlessDuty`/`DutyLog`, `LeaveAsk`, `PersonRequest` and
//   `isWaiting`.
// Does NOT: normalise or apply them (core/notes, core/weapons, core/duty) or hold the AppState that contains them.
// Owner layer: core/model (no fs, no Electron, no React).
// Why: they are stored in kv tables (frozen contract) and shared by commands, the database and the screens.
// Covering tests: test/notes.test.ts, test/weapons.test.ts, test/requests-approve.test.ts.
import type { ISODate } from '../lib/dates';
import type { DutyKind } from './duty';

/**
 * A note (Michael, 24/10: «γράφουμε χαρτάκια και τα ξεχνάμε»). Without pid and cid it is general. rem: reminder day; it
 * shows in «Σήμερα» from that day on, until done. done: when it was completed (stays in «Ολοκληρωμένες»).
 * pids/cids: the soldiers and cadre members it is tied to (none = general); pid/cid: first version only, converted on
 * load (normNote).
 */
export interface Note {
  id: string;
  text: string;
  at: ISODate;
  pids?: number[];
  cids?: string[];
  pid?: number;
  cid?: string;
  rem?: ISODate;
  /** «HH:MM» the reminder wants on its day (PR 2.9, additive; an older version ignores it). */
  remAt?: string;
  star?: boolean;
  done?: ISODate;
}
/** What `editNote` changes (a missing field stays; `rem: ''` removes the reminder and its hour; `remAt: ''` removes the hour). */
export interface NotePatch {
  text?: string;
  who?: { pids?: number[]; cids?: string[] } | null;
  rem?: ISODate | '';
  remAt?: string;
  star?: boolean;
}
/**
 * A weapon move (Michael, 18/10: «όπως οι εξοδούχοι»): it leaves the rack with a reason from the list «Λόγοι εξόδου
 * όπλου»
 * (ΕΚΠ, ΒΟΛΗ…) and a time, and returns with its return reason (ΛΗΞ ΕΚΠ…) and time. Without inDay it is still out.
 * weapon: the weapon number at the time it went out. Times are HH:MM, written by themselves (now) and correctable.
 */
export interface WeaponMove {
  id: string;
  pid: number;
  weapon: string;
  reason: string;
  outDay: ISODate;
  outTime: string;
  inDay?: ISODate;
  inTime?: string;
  inReason?: string;
  note?: string;
}
/**
 * Correction of the time of an armed number (Michael, 24/10): on top of the automatic one, for the row (cycle day,
 * post,
 * first number). out/in: «YYYY-MM-DD HH:MM» (the time may fall on the next day); missing = as computed automatically.
 * Without a matching number it is ignored.
 */
export interface DutyFix {
  id: string;
  day: ISODate;
  post: string;
  n: number;
  out?: string;
  in?: string;
  why: string;
}
/** A duty without a post: counts in the totals, in the rest and in the holidays; not in the same-number rule. */
export interface SeatlessDuty {
  pid: number;
  kind: DutyKind;
  /**
   * The own service the old duty belongs to (`b:<id>`, the fairness key of `dutyType`): it counts in the column of
   * that service. Optional and additive (PR 2.20, P-036): an older version reads the duty as `kind` only.
   */
  t?: string;
  /**
   * The id of the HIGHER office that put this duty (a unit seat sent down, L4.4). Missing = a duty from Excel as today.
   * Optional and additive: an older version reads a plain duty without a seat (still counted).
   */
  x?: string;
  /**
   * The label to show («ΦΡΟΥΡΑ ΣΤΡΑΤΟΠΕΔΟΥ Θ1α», «Σκοπιά · 1ος Λόχος»). Optional and additive: an older version ignores it
   * and reads a plain duty without a seat (still counted).
   */
  l?: string;
  /** The hours 'HH:MM-HH:MM' when known. Optional and additive: an older version ignores it. */
  h?: string;
  /** An armed seat of the higher office (L4.4; read by the weapons in L4.5). Optional and additive: an older version ignores it. */
  a?: true;
  /**
   * The seat of the higher office is its «Δ/Υ» (L4.6): the papers write the code of a Δ/Υ («ΔΥ»), not the code of the kind
   * («ΛΥ»). Optional and additive: an older version ignores it.
   */
  dy?: true;
  /**
   * L5.6: the office whose seat it is, when it is not `x` (a unit seat that a middle office passed down to this platoon). The
   * pool of the unit skips such an entry: the unit's own guards hold it. Optional and additive: an older version ignores it.
   */
  u?: string;
  /** Only in a joined state, never stored: the code the office of the duty writes in the day cell. */
  c?: string;
  /** Only in a joined state, never stored: the ΗΚΑΙ column of the man that day (on one entry of the day). */
  hk?: string;
}
/** Seatless duties per day. */
export type DutyLog = Record<ISODate, SeatlessDuty[]>;
/**
 * The leave part of a request. A soldier's request for the «ΗΚΑΙ» reads «Ο ΣΤΡ … αιτείται {text}.» (5. ΑΙΤΗΣΕΙΣ). A
 * leave
 * request (leave): the commander approves or rejects it; approval turns it into a leave (a Status with req = the id of
 * the
 * request). The «ΗΚΑΙ» gets only the request, once, not also 3. ΑΔΕΙΕΣ (Michael, 18/10).
 * text: what is requested; for a leave the reason (may be empty).
 * Departure/return times are optional (Michael, 21/10): written in the request and passed to the leave on «Εγκρίθηκε».
 * dest: destination (optional), passed to the leave on «Εγκρίθηκε».
 */
export interface LeaveAsk {
  type: 'LEAVE' | 'HON';
  kind?: string;
  from: ISODate;
  to: ISODate;
  fromTime?: string;
  toTime?: string;
  dest?: string;
  // official first day when there is an early departure (then `from`/`fromTime` are the early departure, as in Status)
  leaveFrom?: ISODate;
}
/**
 * A request of a soldier. Approval for all requests (1/11): the other kind of request keeps only decision and decided.
 * old: an old request without an answer (before the version that brought approval to all): shown as «χωρίς απάντηση
 * (παλιά)» and not counted in «περιμένουν» (db.ts oldRequests).
 */
export interface PersonRequest {
  id: string;
  pid: number;
  date: ISODate;
  text: string;
  leave?: LeaveAsk;
  decision?: 'ok' | 'no';
  decided?: ISODate;
  sid?: string;
  old?: boolean;
}
/** Waiting for an answer: no decision and not old. */
export const isWaiting = (r: Pick<PersonRequest, 'decision' | 'old'>) => !r.decision && !r.old;
