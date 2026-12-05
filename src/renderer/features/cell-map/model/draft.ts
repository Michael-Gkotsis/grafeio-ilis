// The draft of a template map on the screen «Χάρτης…» and what the picture shows for it.
//
// Purpose: the draft (`Draft`: the cells of the map, the proposals not yet accepted, the seats «not on this form», the row
//   changes of the form so far), its
//   pure actions (`applySlots`, `acceptProps`, `rejectProps`, `acceptAll`, `skipSeats`, `pickCells`), what the picture
//   shows on every cell (`marksOf`, `valuesOf`) and why «Αποθήκευση και χρήση» is still closed (`whyNotReady`).
// Does NOT: hold React state (useCellMap.ts does), talk to main, or decide what a cell may hold (core/excel-in/cellMapEdit.ts).
// Owner layer: renderer/features/cell-map. Imports core only.
// Why: ported from main (#585, src/renderer/screens/cellMap.ts); the view logic is kept apart from the markup so it is
//   tested without a DOM.
// Covering test: test/cell-map-screen.test.ts.
import type { AppState } from '../../../../core/model/state';
import type { ISODate } from '../../../../core/lib/dates';
import { upper } from '../../../../core/lib/text';
import { stateOn } from '../../../../core/duty/posts';
import { STATE_TARGETS } from '../../../../core/excel-in/listSvc';
import { listRank, mapText, mapValues, type MapSlot, type RowOp } from '../../../../core/excel-in/cellMap';
import {
  deadSeats,
  dropSlots,
  liveSkip,
  mapCheck,
  putSlots,
  type MapModel,
  type SvcOpt,
} from '../../../../core/excel-in/cellMapEdit';

/** The two tabs of the screen. */
export type MapTab = 'map' | 'check';
/** What the map cells show on the picture: their seat, or the person of the day. */
export type Show = 'seats' | 'day';
/** The size of the picture: the whole page in the width of the dialog, or full size. */
export type Zoom = 'fit' | 'full';
/** The colour of a cell on the picture: in the map, a proposal, needs an answer, or (ΗΚΑΙ) an answered heading. */
export type Mark = 'ok' | 'prop' | 'bad' | 'head';

/**
 * The draft of a map: `slots` are in the map, `props` are proposals the user did not answer yet, `skip` are seat keys,
 * `ops` are the row changes of the form so far (the cells of the draft are the places AFTER these changes).
 */
export interface Draft {
  slots: MapSlot[];
  props: MapSlot[];
  skip: string[];
  ops?: RowOp[];
}

/** The result of a trial as the screen needs it here: only the refused cells. */
interface Tried {
  refused: { ref: string; why: string }[];
}

/** The draft a loaded model starts with: the saved map of the same sheet, and the proposals for the other cells. */
export function draftOf(model: Pick<MapModel, 'saved' | 'sheet' | 'props' | 'ops'>): Draft {
  const slots = model.saved && model.saved.sheet === model.sheet ? model.saved.slots : [];
  const have = new Set(slots.map((slot) => slot.ref));
  return {
    slots,
    props: model.props.filter((slot) => !have.has(slot.ref)),
    skip: model.saved?.skip || [],
    ops: model.ops || [],
  };
}

/** The draft with new map cells and proposals: a seat that got a cell leaves «not on this form». */
const withCells = (d: Draft, slots: MapSlot[], props: MapSlot[]): Draft => ({
  ...d,
  slots,
  props,
  skip: liveSkip(d.skip, slots),
});

/** Puts `add` into the map and takes the cells `drop` out; a proposal on any of these cells is answered. */
export function applySlots(d: Draft, add: MapSlot[], drop: string[] = []): Draft {
  const refs = [...add.map((slot) => slot.ref), ...drop];
  return withCells(d, putSlots(dropSlots(d.slots, drop), add), dropSlots(d.props, refs));
}

/** Accepts the proposals of the cells `refs`: they enter the map. */
export function acceptProps(d: Draft, refs: string[]): Draft {
  const accepted = d.props.filter((slot) => refs.includes(slot.ref));
  return withCells(d, putSlots(d.slots, accepted), dropSlots(d.props, refs));
}

/** Rejects the proposals of the cells `refs`. */
export function rejectProps(d: Draft, refs: string[]): Draft {
  return { ...d, props: dropSlots(d.props, refs) };
}

/** Accepts every proposal. */
export function acceptAll(d: Draft): Draft {
  return withCells(d, putSlots(d.slots, d.props), []);
}

/** Marks the seats `keys` as «not on this form» (`on`) or takes the mark off. */
export function skipSeats(d: Draft, keys: string[], on: boolean): Draft {
  const skip = on ? [...new Set([...d.skip, ...keys])] : d.skip.filter((k) => !keys.includes(k));
  return { ...d, skip };
}

/**
 * The selection after a click or a drag on the cells `refs`.
 * @param add Ctrl or Shift was down: the cells join the selection; one cell that is selected already leaves it
 */
export function pickCells(selected: string[], refs: string[], add: boolean): string[] {
  if (!add) return refs;
  if (refs.length === 1 && selected.includes(refs[0])) return selected.filter((ref) => ref !== refs[0]);
  return [...new Set([...selected, ...refs])];
}

/** The colour of every cell of the draft: proposals, then map cells over them, then dead seats over both. */
export function marksOf(svcs: SvcOpt[], d: Draft): Record<string, Mark> {
  const own = (slots: MapSlot[], mark: Mark) =>
    slots.filter((slot) => !slot.sheet).map((slot): [string, Mark] => [slot.ref, mark]);
  return Object.fromEntries([...own(d.props, 'prop'), ...own(d.slots, 'ok'), ...own(deadSeats(svcs, d.slots), 'bad')]);
}

/** The place of a list cell among the cells of its state, from 0 (`listRank` of the map cells or of the proposals). */
type RankOf = (slot: { state: string; i: number }) => number;

/**
 * A short text for a cell on the picture: the seat, the place in a state list, or the text for the day.
 * @param rank the place of a list cell with no holes (a list with cells 1 and 3 shows «1» and «2»); without it, `i`
 */
export function shortLabel(slot: MapSlot, svcs: SvcOpt[], date: ISODate, rank?: RankOf): string {
  if (slot.t === 'text') return upper(mapText(slot.text, date));
  if (slot.t === 'count') return '';
  const tail = { who: '', name: '', rank: ' (βαθμός)', last: ' (επώνυμο)', first: ' (όνομα)' }[slot.part];
  if (slot.t === 'list') {
    const state = STATE_TARGETS.find((target) => target.value === slot.state)?.label || slot.state;
    return state.replace(/ \(.*$/, '') + ' ' + ((rank ? rank(slot) : slot.i) + 1) + tail;
  }
  const seat = svcs.flatMap((svc) => svc.seats).find((x) => x.k === slot.k);
  return seat ? seat.label + tail : '(' + slot.k + ')';
}

/**
 * What every cell of the draft (map cells and proposals) shows on the picture in place of the text of the file.
 * @param show `seats` = the seat of the cell; `day` = the person the cell gets on `date` (in capitals, empty when nobody)
 */
export function valuesOf(
  model: Pick<MapModel, 'phase' | 'sheet' | 'hash'>,
  d: Draft,
  show: Show,
  date: ISODate,
  state: AppState,
  svcs: SvcOpt[],
): Record<string, string> {
  const all = [...d.props, ...d.slots].filter((slot) => !slot.sheet);
  if (show === 'seats') {
    const inMap = listRank(d.slots);
    const inProps = listRank(d.props);
    return Object.fromEntries(
      all.map((slot) => [slot.ref, shortLabel(slot, svcs, date, d.slots.includes(slot) ? inMap : inProps)]),
    );
  }
  const map = {
    id: '',
    kind: 'services' as const,
    phase: model.phase,
    name: '',
    sheet: model.sheet,
    hash: model.hash,
    done: true,
    slots: all,
  };
  return Object.fromEntries(
    mapValues(stateOn(state, model.phase, date), date, map).map((cell) => [
      cell.ref,
      cell.value == null ? '' : upper(String(cell.value)),
    ]),
  );
}

/** Why «Αποθήκευση και χρήση» is still closed, as the user reads it; empty = it is open. */
export function whyNotReady(svcs: SvcOpt[], d: Draft, trial: Tried | null): string {
  if (!d.slots.length) return 'Ο χάρτης δεν έχει κανένα κελί';
  const dead = deadSeats(svcs, d.slots);
  if (dead.length) return 'Κελιά με θέση που δεν υπάρχει πια: ' + dead.map((slot) => slot.ref).join(', ');
  const check = mapCheck(svcs, d.slots, d.skip);
  if (check.noCell.length) return 'Θέσεις χωρίς κελί: ' + check.noCell.map((svc) => svc.label).join(', ');
  if (trial?.refused.length) return 'Κελιά που δεν γράφονται: ' + trial.refused.map((x) => x.ref).join(', ');
  return '';
}
