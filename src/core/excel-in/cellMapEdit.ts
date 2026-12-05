// The screen «Χάρτης…» of a services form of another unit: its model and the actions on the draft of a map.
//
// Purpose: the shapes main and the screen exchange (`MapModel`, `MapTryReq`, `MapSaveReq`, `MapTryRes`), cell helpers
//   (`refRC`, `rcRef`, `sortRefs`, `boxRefs`), the services of the app for a phase (`mapServices`), the actions on the draft
//   (`putSlots`, `dropSlots`, `seatSlots`, `listSlots`), the row changes on the draft (`rowAfter`, `shiftSlots`, `backOp`,
//   `copiedRows`), the check before a save (`mapCheck`, `deadSeats`) and the text with the day in it that a cell of the
//   form suggests (`textWithDay`).
// Does NOT: read or write a file (main/cellMapModel.ts does), make the proposals (cellMapPropose.ts does) or draw anything.
// Owner layer: core/excel-in (pure).
// Why: step 2 of the template map (@decision Michael 4/12): the user says on a picture of the sheet what goes into each
//   cell. The draft lives on the screen; nothing here touches a file, so every action can be tested without one.
// Covering test: test/cell-map-screen.test.ts.
import type { AppState } from '../model/state';
import type { Phase, Post } from '../model/duty';
import type { ISODate } from '../lib/dates';
import { postsOf } from '../duty/posts';
import { STATE_TARGETS, svcTargets } from './listSvc';
import { listRank, type CellMap, type MapHead, type MapSlot, type RowOp, type SeatPart } from './cellMap';

/** What main sends to the screen (the picture of the sheet travels next to it: `MapScreen` in shared/ipc/cellMap.ts). */
export interface MapModel {
  ok: true;
  file: string;
  /** The file name without folder and extension. */
  name: string;
  /** sha1 of the file, hex: the key of the map. */
  hash: string;
  sheets: string[];
  sheet: string;
  phase: Phase;
  /** Cell «E10» to the text the file has there now (only cells with text; cut to 120 characters). */
  texts: Record<string, string>;
  /** Cells with a formula: the app never writes them. */
  fx: string[];
  /** The proposals of the app (never written before the user accepts them). */
  props: MapSlot[];
  /** The map already saved for this file and this phase. */
  saved: CellMap | null;
  /** The row changes the picture and the texts already have (the cells count after them). */
  ops?: RowOp[];
  /** Without it: 'services'. For 'hkai' (step 3, cellMapHk.ts) `phase` has no effect and `props` is empty. */
  kind?: CellMap['kind'];
  /** ΗΚΑΙ only: the headings the app reads with certainty (proposals). */
  heads?: MapHead[];
  /** ΗΚΑΙ only: the cells inside a merge, not its first cell; the app never writes them. */
  kids?: string[];
  /**
   * «Το αρχείο άλλαξε» (step 4a): `saved` is then the map of the earlier file, moved onto this one (it is not saved).
   */
  moved?: MapMoved;
}

/** What the comparison of the new file with the kept copy found (cellMapMove.ts). Cells are A1 references. */
export interface MapMoved {
  /** How many map cells are in the same place. */
  same: number;
  /** The cells found in another place (the new place). */
  moved: string[];
  /** The cells not found: the old place and what the app wrote there. */
  lost: { ref: string; what: string }[];
  /** ΗΚΑΙ: the texts of the headings not found. */
  heads: string[];
  /** How many row changes of the map were not done on the new file. */
  opsLost: number;
  /** The rows of the new file with text that are new or changed. */
  rows: number[];
  /** The same for columns, as letters. */
  cols: string[];
  /** The map cells on the earlier form (for the picture «Όπως ήταν»). */
  was: string[];
  /** The sheet of the map is not in the new file (its name): nothing was carried. */
  gone?: string;
  /** The new file already has a draft of the user: he has seen the new places. */
  seen?: boolean;
}

/** A trial of the draft for the day `date` (ISO). */
export interface MapTryReq {
  file?: string;
  sheet: string;
  phase: Phase;
  slots: MapSlot[];
  skip: string[];
  ops?: RowOp[];
  /** ΗΚΑΙ only: the headings the user answered. */
  heads?: MapHead[];
  /** Main sets it from the form; without it: 'services'. */
  kind?: CellMap['kind'];
  date: ISODate;
}

/** A save of the draft. `done` false = «for later»: the app does not use the map yet. */
export interface MapSaveReq {
  file?: string;
  sheet: string;
  phase: Phase;
  slots: MapSlot[];
  skip: string[];
  ops?: RowOp[];
  /** ΗΚΑΙ only: the headings the user answered. */
  heads?: MapHead[];
  /** Main sets it from the form; without it: 'services'. */
  kind?: CellMap['kind'];
  done: boolean;
}

/** The result of a trial: how many cells were written, the cells the safe writer refused, the warnings of the day. */
export interface MapTryRes {
  ok: true;
  written: number;
  refused: { ref: string; why: string }[];
  warnings: string[];
}

/** Row and column (both from 1) of an A1 reference; `{ r: 0, c: 0 }` for a text that is not one. */
export function refRC(ref: string): { r: number; c: number } {
  const m = /^([A-Z]+)(\d+)$/.exec(ref);
  if (!m) return { r: 0, c: 0 };
  const c = m[1].split('').reduce((sum, ch) => sum * 26 + ch.charCodeAt(0) - 64, 0);
  return { r: Number(m[2]), c };
}

/** The A1 reference of row `r` and column `c` (both from 1). */
export function rcRef(r: number, c: number): string {
  const letters = (n: number): string =>
    n > 0 ? letters(Math.floor((n - 1) / 26)) + String.fromCharCode(65 + ((n - 1) % 26)) : '';
  return letters(c) + r;
}

/** The cells without repeats, top to bottom and then left to right: the order in which cells take seats. */
export function sortRefs(refs: string[]): string[] {
  return [...new Set(refs)].sort((a, b) => {
    const x = refRC(a);
    const y = refRC(b);
    return x.r - y.r || x.c - y.c;
  });
}

/** The cells of the box between two cells (a drag); only the ones the picture has (`has`). */
export function boxRefs(a: string, b: string, has: (ref: string) => boolean): string[] {
  const x = refRC(a);
  const y = refRC(b);
  const rows = Array.from({ length: Math.abs(x.r - y.r) + 1 }, (_, i) => Math.min(x.r, y.r) + i);
  const cols = Array.from({ length: Math.abs(x.c - y.c) + 1 }, (_, i) => Math.min(x.c, y.c) + i);
  return rows.flatMap((r) => cols.map((c) => rcRef(r, c))).filter(has);
}

/** One service of the app with its seats in order (Λ/Υ and Δ/Υ are services with one seat). */
export interface SvcOpt {
  value: string;
  label: string;
  seats: { k: string; label: string }[];
}

/** The seats of `phase` (the active phase reads the settings as they are). */
export function phasePosts(s: AppState, phase: Phase): Post[] {
  return postsOf(s.settings.phase === phase ? s.settings : { ...s.settings, phase });
}

/** The services of the app that the form of `phase` can show: only the ones with seats. */
export function mapServices(s: AppState, phase: Phase): SvcOpt[] {
  return svcTargets(s, phasePosts(s, phase), phase)
    .filter((target) => !target.kept && target.posts.length)
    .map((target) => ({
      value: target.value,
      label: target.label,
      seats: target.posts.map((post) => ({ k: post.k, label: post.label })),
    }));
}

const at = (slot: { ref: string; sheet?: string }) => (slot.sheet || '') + '!' + slot.ref;

/** The draft with `add` in it: a new cell takes the place of the one that was in the same cell. */
export function putSlots(slots: MapSlot[], add: MapSlot[]): MapSlot[] {
  const taken = new Set(add.map(at));
  return [...slots.filter((slot) => !taken.has(at(slot))), ...add];
}

/** The draft without the cells `refs` of the map's own sheet. */
export function dropSlots(slots: MapSlot[], refs: string[]): MapSlot[] {
  const gone = new Set(refs);
  return slots.filter((slot) => slot.sheet || !gone.has(slot.ref));
}

/** The slot of the cell `ref` on the map's own sheet. */
export function slotAt(slots: MapSlot[], ref: string): MapSlot | undefined {
  return slots.find((slot) => !slot.sheet && slot.ref === ref);
}

/**
 * The seats of a service that have no cell yet for this part. The cells `refs` do not count: they take a seat again.
 * @returns seat keys in the order of the service; empty when every seat has a cell
 */
export function freeSeats(svc: SvcOpt, slots: MapSlot[], part: SeatPart, refs: string[]): string[] {
  const own = new Set(refs);
  const used = new Set(
    slots.flatMap((slot) => (slot.t === 'seat' && slot.part === part && !own.has(slot.ref) ? [slot.k] : [])),
  );
  return svc.seats.map((seat) => seat.k).filter((k) => !used.has(k));
}

/** Cell i gets seat i (top to bottom); cells with no seat left get nothing. */
export function seatSlots(refs: string[], seats: string[], part: SeatPart): MapSlot[] {
  return sortRefs(refs).flatMap((ref, i): MapSlot[] => (seats[i] ? [{ ref, t: 'seat', k: seats[i], part }] : []));
}

/** A state list: the cells go on after the cells the list has already for this part (1st, 2nd... top to bottom). */
export function listSlots(slots: MapSlot[], refs: string[], state: string, part: SeatPart): MapSlot[] {
  const own = new Set(refs);
  const next = slots.reduce(
    (max, slot) =>
      slot.t === 'list' && slot.state === state && slot.part === part && !own.has(slot.ref)
        ? Math.max(max, slot.i + 1)
        : max,
    0,
  );
  return sortRefs(refs).map((ref, j): MapSlot => ({ ref, t: 'list', state, i: next + j, part }));
}

/** Row `r` (from 1) after the row change; null when the change deletes it. */
export function rowAfter(op: RowOp, r: number): number | null {
  if (op.t === 'copy') return r > op.to ? r + op.n : r;
  if (r < op.r) return r;
  return r < op.r + op.n ? null : r - op.n;
}

/**
 * The cells after a row change: a cell on a deleted row goes, the cells below follow their row. Cells of another sheet
 * do not move. The new rows of a copy have no cells: the user says what goes there.
 */
export function shiftSlots(slots: MapSlot[], op: RowOp): MapSlot[] {
  return slots.flatMap((slot): MapSlot[] => {
    if (slot.sheet) return [slot];
    const at = refRC(slot.ref);
    const r = rowAfter(op, at.r);
    if (r == null) return [];
    return [r === at.r ? slot : { ...slot, ref: rcRef(r, at.c) }];
  });
}

/** The cells a row change removes (kept so that the undo brings them back). */
export function goneSlots(slots: MapSlot[], op: RowOp): MapSlot[] {
  return slots.filter((slot) => !slot.sheet && rowAfter(op, refRC(slot.ref).r) == null);
}

/** The change that moves the cells back to the rows they had before `op`. Only for `shiftSlots`: no file runs it. */
export function backOp(op: RowOp): RowOp {
  return op.t === 'copy' ? { t: 'del', r: op.to + 1, n: op.n } : { t: 'copy', r: op.r, n: op.n, to: op.r - 1 };
}

/**
 * The rows of the form (as they are after all the changes) that are copies. Their texts are copied, so the list
 * detection proposes nothing there.
 */
export function copiedRows(ops: RowOp[]): Set<number> {
  const rows = ops.reduce<number[]>((sofar, op) => {
    const moved = sofar.map((r) => rowAfter(op, r)).filter((r): r is number => r != null);
    return op.t === 'copy' ? [...moved, ...Array.from({ length: op.n }, (_, i) => op.to + 1 + i)] : moved;
  }, []);
  return new Set(rows);
}

/** The rows the selected cells span, from the first to the last; null with no cell. */
export function selRows(refs: string[]): { r: number; n: number } | null {
  const rows = refs.map((ref) => refRC(ref).r).filter((r) => r > 0);
  if (!rows.length) return null;
  const r = Math.min(...rows);
  return { r, n: Math.max(...rows) - r + 1 };
}

/** «τη γραμμή 9» or «τις γραμμές 9–10»; `one` and `many` give another case of the Greek article. */
export function rowsText(rows: { r: number; n: number }, one = 'τη γραμμή ', many = 'τις γραμμές '): string {
  return rows.n === 1 ? one + rows.r : many + rows.r + '–' + (rows.r + rows.n - 1);
}

/** How many rows the changes deleted and how many they added, in total. */
export function opsCount(ops: RowOp[]): { del: number; add: number } {
  return {
    del: ops.reduce((sum, op) => sum + (op.t === 'del' ? op.n : 0), 0),
    add: ops.reduce((sum, op) => sum + (op.t === 'copy' ? op.n : 0), 0),
  };
}

/** What a draft has and what it lacks. `noCell` = services with seats that have no name cell and no «not on this form». */
export interface MapCheck {
  noCell: SvcOpt[];
  seats: number;
  lists: number;
  texts: number;
}

/**
 * The check before a save. A cell for the rank alone does not count as a cell of the seat.
 * @param skip seat keys the user said are not on this form
 */
export function mapCheck(svcs: SvcOpt[], slots: MapSlot[], skip: string[]): MapCheck {
  const named = new Set([
    ...skip,
    ...slots.flatMap((slot) => (slot.t === 'seat' && slot.part !== 'rank' ? [slot.k] : [])),
  ]);
  const noCell = svcs
    .map((svc) => ({ ...svc, seats: svc.seats.filter((seat) => !named.has(seat.k)) }))
    .filter((svc) => svc.seats.length);
  const count = (t: MapSlot['t']) => slots.filter((slot) => slot.t === t).length;
  return { noCell, seats: count('seat'), lists: count('list'), texts: count('text') };
}

/** The Greek name of each part of a person. */
export const PART_LABEL: Record<SeatPart, string> = {
  who: 'Βαθμός και ονοματεπώνυμο',
  name: 'Ονοματεπώνυμο',
  last: 'Επώνυμο',
  first: 'Όνομα',
  rank: 'Βαθμός',
};

/**
 * What a map cell holds, for the screen.
 * @param slots the cells of the map: with them a list cell shows the person it really takes (`listRank`, no holes)
 */
export function slotLabel(slot: MapSlot, svcs: SvcOpt[], slots?: MapSlot[]): string {
  if (slot.t === 'seat') {
    const seat = svcs.flatMap((svc) => svc.seats).find((x) => x.k === slot.k);
    return seat ? seat.label + ' · ' + PART_LABEL[slot.part] : 'Θέση που δεν υπάρχει πια (' + slot.k + ')';
  }
  if (slot.t === 'list') {
    const state = STATE_TARGETS.find((target) => target.value === slot.state)?.label || slot.state;
    return state + ' · ' + ((slots ? listRank(slots)(slot) : slot.i) + 1) + 'ος · ' + PART_LABEL[slot.part];
  }
  if (slot.t === 'text') return slot.text ? 'Κείμενο: ' + slot.text : 'Άδειο κελί';
  return 'Αριθμός';
}

/**
 * The seats «not on this form» that still have no name cell: a seat that got a cell leaves the list (else the screen
 * says it is not on the form while the app writes it). A cell for the rank alone does not count.
 */
export function liveSkip(skip: string[], slots: MapSlot[]): string[] {
  const named = new Set(slots.flatMap((slot) => (slot.t === 'seat' && slot.part !== 'rank' ? [slot.k] : [])));
  return skip.filter((k) => !named.has(k));
}

/** Seat cells whose seat is not in the app any more (the service was deleted or changed): they need an answer again. */
export function deadSeats(svcs: SvcOpt[], slots: MapSlot[]): MapSlot[] {
  const keys = new Set(svcs.flatMap((svc) => svc.seats.map((seat) => seat.k)));
  return slots.filter((slot) => slot.t === 'seat' && !keys.has(slot.k));
}

const WEEKDAYS = /(ΔΕΥΤΕΡΑ|ΤΡΙΤΗ|ΤΕΤΑΡΤΗ|ΠΕΜΠΤΗ|ΠΑΡΑΣΚΕΥΗ|ΣΑΒΒΑΤΟ|ΚΥΡΙΑΚΗ)/;
const NUM_DATE = /\d{1,2}\s*[/.-]\s*\d{1,2}\s*[/.-]\s*\d{2,4}/;
const LONG_DATE = /\d{1,2}\s+[Α-ΩA-Z]{3,}\.?\s+\d{4}/;
// a title that ends where the date goes: «… ΤΗΣ», «… ΤΗΣ 5», «… ΤΗΣ ……»
const OPEN_END = /((?:^|\s)(?:ΤΗΣ|ΤΗΝ|ΣΤΙΣ|ΓΙΑ|ΗΜΕΡΑΣ|ΗΜΕΡΟΜΗΝΙΑ:?))\s*(?:\d{1,2}|[_….]{2,})?$/;

/**
 * The text with the day in it that the text of a form cell suggests: «… ΤΗΣ 01/01/2026» gives «… ΤΗΣ {date}».
 * @returns null when the text has no date and no weekday
 */
export function textWithDay(raw: string): string | null {
  const text = raw.replace(/\s+/g, ' ').trim();
  if (!text) return null;
  const numeric = text.replace(NUM_DATE, '{date}');
  const long = numeric === text ? text.replace(LONG_DATE, '{dateLong}') : numeric;
  const dated = long === text ? text.replace(OPEN_END, '$1 {dateLong}') : long;
  const out = dated.replace(WEEKDAYS, '{weekday}');
  return out === text ? null : out;
}
