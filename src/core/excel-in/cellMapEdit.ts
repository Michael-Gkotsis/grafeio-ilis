// The screen «Χάρτης…» of a services form of another unit: its model and the actions on the draft of a map.
//
// Purpose: the shapes main and the screen exchange (`MapModel`, `MapTryReq`, `MapSaveReq`, `MapTryRes`), cell helpers
//   (`sortRefs`, `boxRefs`), the services of the app for a phase (`mapServices`), the actions on the draft
//   (`putSlots`, `dropSlots`, `seatSlots`, `listSlots`), the check before a save (`mapCheck`, `deadSeats`) and the text
//   with the day in it that a cell of the form suggests (`textWithDay`). The A1 helpers and the row and column changes
//   on the draft (`refRC`, `rcRef`, `rowAfter`, `shiftSlots`, `backOp`, `copiedRows`...) are in cellMapShift.ts and are
//   exported again from here; so are the cells of other sheets and the name lists of a draft (cellMapSide.ts, step 5).
// Does NOT: read or write a file (main/cellMapModel.ts does), make the proposals (cellMapPropose.ts does) or draw anything.
// Owner layer: core/excel-in (pure).
// Why: step 2 of the template map (@decision Michael 4/12): the user says on a picture of the sheet what goes into each
//   cell. The draft lives on the screen; nothing here touches a file, so every action can be tested without one.
// Covering test: test/cell-map-screen.test.ts.
import type { AppState } from '../model/state';
import type { Phase, Post } from '../model/duty';
import type { OwnField } from '../model/ownField';
import type { ISODate } from '../lib/dates';
import { postsOf } from '../duty/posts';
import { blocksOf } from '../model/settingsAccess';
import { svcTargets } from './listSvc';
import { foldVersions } from './cellMapVersions';
import { backSlotLabel } from './cellMapBack';
import { MORE_LABEL, listKey, listLabel } from './cellMapLists';
import {
  columnKey,
  isNamePart,
  listRank,
  type CellMap,
  type ComboPart,
  type ListPart,
  type MapHead,
  type MapSlot,
  type MultiFields,
  type RowOp,
  type SeatPart,
} from './cellMap';
import { partName } from './cellMapCombo';
import { cdOf } from './cellMapSources';
import { seatHasCell } from './cellMapSeats';
import { rcRef, refRC } from './cellMapShift';

export {
  backOp,
  colAfter,
  copiedRows,
  goneSlots,
  hideOps,
  opsCols,
  opsCount,
  rcRef,
  refAfter,
  refRC,
  rowAfter,
  rowsText,
  selRows,
  shiftSlots,
  type Shift,
} from './cellMapShift';
export { liveGrow, listSums, sideCount, unviewSlots, viewSlots, type ListSum } from './cellMapSide';
export { svcCaption } from './cellMapVersions';
export { aheadOnRows, aheadText, type AheadSvc } from './cellMapHide';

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
  /** The cells inside a merge, not its first cell; the app never writes them. */
  kids?: string[];
  /** ΗΚΑΙ only: a label of a single line («ΤΙΜΩΡΗΜΕΝΟΙ:») → the box to its right with a cell look (`lineLabels`; PR 2.14). */
  boxes?: Record<string, string>;
  /** ΗΚΑΙ only: the first cell of every merge → how many rows and columns it takes («Πρόσθεσε στο έντυπο», step 4b). */
  spans?: Record<string, [number, number]>;
  /**
   * Cells with a formula that reads a row (column) which got a new one next to it, written in a way the app does not
   * change: the screen lists them for the user.
   */
  opNotes?: string[];
  /**
   * «Το αρχείο άλλαξε» (step 4a): `saved` is then the map of the earlier file, moved onto this one (it is not saved).
   */
  moved?: MapMoved;
  /**
   * Step 5: another sheet of the file, not the sheet of the map (no row changes, no `saved`): its cells go into the
   * same map with its name.
   */
  side?: boolean;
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
  /** Seats of `skip` confirmed not on the form even on days with a person (`CellMap.skipSeen`). */
  skipSeen?: string[];
  /** Old cells the user left as they are (`CellMap.keep`). */
  keep?: string[];
  ops?: RowOp[];
  /** ΗΚΑΙ only: the headings the user answered. */
  heads?: MapHead[];
  /** The name lists that take new rows (step 5). */
  grow?: string[];
  /** P-178: the user said the ΔΝ may be in the list «Εξοδούχοι» and in a ΔΝ list (`CellMap.dnBoth`). */
  dnBoth?: boolean;
  /** Main sets it from the form; without it: 'services'. */
  kind?: CellMap['kind'];
  date: ISODate;
  /** The sheet the picture of the trial shows; without it: the sheet of the map. */
  view?: string;
}

/** A save of the draft. `done` false = «for later»: the app does not use the map yet. */
export interface MapSaveReq {
  file?: string;
  sheet: string;
  phase: Phase;
  slots: MapSlot[];
  skip: string[];
  /** Seats of `skip` confirmed not on the form even on days with a person (`CellMap.skipSeen`). */
  skipSeen?: string[];
  /** Old cells the user left as they are (`CellMap.keep`). */
  keep?: string[];
  ops?: RowOp[];
  /** ΗΚΑΙ only: the headings the user answered. */
  heads?: MapHead[];
  /** The name lists that take new rows (step 5). */
  grow?: string[];
  /** P-178: the user said the ΔΝ may be in the list «Εξοδούχοι» and in a ΔΝ list (`CellMap.dnBoth`). */
  dnBoth?: boolean;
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
  /** The day the newest version of the service starts (a service with «Νέα έκδοση από…» is one entry). */
  from?: ISODate;
  seats: { k: string; label: string }[];
}

/** The seats of `phase` (the active phase reads the settings as they are). */
export function phasePosts(s: AppState, phase: Phase): Post[] {
  return postsOf(s.settings.phase === phase ? s.settings : { ...s.settings, phase });
}

/** The services of the app that the form of `phase` can show: only the ones with seats. */
export function mapServices(s: AppState, phase: Phase): SvcOpt[] {
  const targets = svcTargets(s, phasePosts(s, phase), phase);
  return foldVersions(blocksOf(s.settings, phase) || [], targets)
    .filter((target) => !target.kept && target.posts.length)
    .map((target) => ({
      value: target.value,
      label: target.label,
      ...(target.from ? { from: target.from } : {}),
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
 * The seats of a service that have no cell yet for this part (any cell with a name counts for a name part). The cells
 * `refs` do not count: they take a seat again.
 * @returns seat keys in the order of the service; empty when every seat has a cell
 */
export function freeSeats(svc: SvcOpt, slots: MapSlot[], part: SeatPart, refs: string[], parts?: ComboPart[]): string[] {
  return svc.seats.map((seat) => seat.k).filter((k) => !seatHasCell(slots, k, part, refs, parts));
}

/** Cell i gets seat i (top to bottom); cells with no seat left get nothing. */
export function seatSlots(refs: string[], seats: string[], part: SeatPart): MapSlot[] {
  return sortRefs(refs).flatMap((ref, i): MapSlot[] => (seats[i] ? [{ ref, t: 'seat', k: seats[i], part }] : []));
}

/**
 * A name list: the cells go on after the cells the list has already for this column (1st, 2nd... top to bottom). The
 * cells with the same number are the row of one person. A cell of another sheet with the same reference is not `refs`.
 */
export function listSlots(
  slots: MapSlot[],
  refs: string[],
  state: string,
  part: ListPart,
  multi: MultiFields = {},
  parts?: ComboPart[],
): MapSlot[] {
  const own = new Set(refs);
  const key = listKey({ state, ...multi });
  const next = slots.reduce(
    (max, slot) =>
      slot.t === 'list' && listKey(slot) === key && columnKey(slot) === columnKey({ part, parts }) && (slot.sheet || !own.has(slot.ref))
        ? Math.max(max, slot.i + 1)
        : max,
    0,
  );
  return sortRefs(refs).map((ref, j): MapSlot => ({ ref, t: 'list', state, ...multi, i: next + j, part }));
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
    ...slots.flatMap((slot) => (slot.t === 'seat' && isNamePart(slot.part) ? [slot.k] : [])),
  ]);
  const noCell = svcs
    .map((svc) => ({ ...svc, seats: svc.seats.filter((seat) => !named.has(seat.k)) }))
    .filter((svc) => svc.seats.length);
  const count = (t: MapSlot['t']) => slots.filter((slot) => slot.t === t).length;
  return { noCell, seats: count('seat'), lists: count('list'), texts: count('text') };
}

/** The Greek name of each part of a person and of each more column of a name list. */
export const PART_LABEL: Record<ListPart, string> = {
  who: 'Βαθμός και ονοματεπώνυμο',
  name: 'Ονοματεπώνυμο',
  last: 'Επώνυμο',
  first: 'Όνομα',
  rank: 'Βαθμός',
  whoSpec: 'Βαθμός (Ο/Σ) και ονοματεπώνυμο',
  wpn: 'Αριθμός όπλου',
  ...MORE_LABEL,
  own: 'Δικό μου πεδίο',
};

/** What a seat or list cell writes of the person, for the screen: a combination says its parts («Βαθμός + Επώνυμο + Όνομα»). */
export const partLabel = (slot: { part: ListPart; parts?: ComboPart[] }, own?: readonly OwnField[]): string =>
  slot.parts?.length ? slot.parts.map((part) => partName(part, own)).join(' + ') : PART_LABEL[slot.part];

/**
 * What a map cell holds, for the screen.
 * @param slots the cells of the map: with them a list cell shows the person it really takes (`listRank`, no holes)
 * @param cadre the cadre duties of the settings (`cadreServices`): with them a `cd:` cell shows the name of the duty
 */
export function slotLabel(
  slot: MapSlot,
  svcs: SvcOpt[],
  slots?: MapSlot[],
  cadre?: { value: string; label: string }[],
  own?: readonly OwnField[],
): string {
  if (slot.t === 'seat' && cdOf(slot.k) != null) {
    const name = cadre?.find((x) => x.value === slot.k)?.label || cdOf(slot.k);
    return 'Υπηρεσία στελέχους ' + name + ' · ' + partLabel(slot, own);
  }
  if (slot.t === 'seat') {
    const seat = svcs.flatMap((svc) => svc.seats).find((x) => x.k === slot.k);
    return seat ? seat.label + ' · ' + partLabel(slot, own) : 'Θέση που δεν υπάρχει πια (' + slot.k + ')';
  }
  if (slot.t === 'list') {
    const person = (slots ? listRank(slots)(slot) : slot.i) + 1;
    return listLabel(listKey(slot)) + ' · ' + person + 'ος · ' + partLabel(slot, own);
  }
  if (slot.t === 'text') return slot.text ? 'Κείμενο: ' + slot.text : 'Άδειο κελί';
  if (slot.t === 'back') return backSlotLabel(slot, slots);
  return 'Αριθμός';
}

/**
 * The seats «not on this form» that still have no name cell: a seat that got a cell leaves the list (else the screen
 * says it is not on the form while the app writes it). A cell for the rank alone does not count.
 */
export function liveSkip(skip: string[], slots: MapSlot[]): string[] {
  const named = new Set(slots.flatMap((slot) => (slot.t === 'seat' && isNamePart(slot.part) ? [slot.k] : [])));
  return skip.filter((k) => !named.has(k));
}

/** Seat cells whose seat is not in the app any more (the service was deleted or changed): they need an answer again. */
export function deadSeats(svcs: SvcOpt[], slots: MapSlot[]): MapSlot[] {
  const keys = new Set(svcs.flatMap((svc) => svc.seats.map((seat) => seat.k)));
  // a cadre duty (`cd:`) is not a seat of the app's services: it is never dead for that reason
  return slots.filter((slot) => slot.t === 'seat' && cdOf(slot.k) == null && !keys.has(slot.k));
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
