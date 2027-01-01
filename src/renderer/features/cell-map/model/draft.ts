// The draft of a template map on the screen «Χάρτης…» and what the picture shows for it.
//
// Purpose: the draft (`Draft`: the cells of the map, the proposals not yet accepted, the seats «not on this form», the row
//   changes of the form so far, the lists that take new rows), its
//   pure actions (`applySlots`, `acceptProps`, `rejectProps`, `acceptAll`, `skipSeats`, `pickCells`), what the picture
//   shows on every cell (`marksOf`, `valuesOf`) and why «Αποθήκευση και χρήση» is still closed (`whyNotReady`).
// Does NOT: hold React state (useCellMap.ts does), talk to main, or decide what a cell may hold (core/excel-in/cellMapEdit.ts).
// Owner layer: renderer/features/cell-map. Imports core only.
// Why: ported from main (#585, src/renderer/screens/cellMap.ts); the view logic is kept apart from the markup so it is
//   tested without a DOM.
//   Step 5: a cell of ANOTHER sheet of the file has `sheet`; the proposals and the picture are of the sheet on the
//   screen (cells with no `sheet`), and the Εξοδούχοι file (`outs`) has no seats.
// Covering test: test/cell-map-screen.test.ts, test/cell-map-lists-screen.test.ts, test/cell-map-outs.test.ts.
import type { AppState } from '../../../../core/model/state';
import type { ISODate } from '../../../../core/lib/dates';
import { upper } from '../../../../core/lib/text';
import { stateOn } from '../../../../core/duty/posts';
import { listKey, listLabel } from '../../../../core/excel-in/cellMapLists';
import { isOwnPart, listRank, mapText, mapValues, type MapSlot, type RowOp } from '../../../../core/excel-in/cellMap';
import { ownPartName } from '../../../../core/excel-in/cellMapOwn';
import {
  deadSeats,
  dropSlots,
  liveSkip,
  mapCheck,
  putSlots,
  type MapModel,
  type SvcOpt,
} from '../../../../core/excel-in/cellMapEdit';
import { DN_ASK, dnToExit, dnTwice } from '../../../../core/excel-in/cellMapDn';
import { oldSay } from '../../../../core/excel-in/cellMapOld';
import { comboProps } from '../../../../core/excel-in/cellMapCombo';
import { hoursProps } from '../../../../core/excel-in/cellMapHoursProps';
import { cadreServices } from '../../../../core/excel-in/cellMapSources';
import type { OldCell } from '../../../../core/excel-in/cellMapOld';
import { PART_SHORT } from './lists';
import { answerOld, type OldAnswer } from './old';

/** The two tabs of the screen. */
export type MapTab = 'map' | 'check';
/** What the map cells show on the picture: their seat, or the person of the day. */
export type Show = 'seats' | 'day';
/** The size of the picture: the whole page in the width of the dialog, or full size. */
export type Zoom = 'fit' | 'full';
/**
 * The colour of a cell on the picture: in the map, a proposal, needs an answer, (ΗΚΑΙ) an answered heading, or `old` = an
 * old text of the form with no answer yet (orange).
 */
export type Mark = 'ok' | 'prop' | 'bad' | 'head' | 'old';

/**
 * The draft of a map: `slots` are in the map, `props` are proposals the user did not answer yet, `skip` are seat keys,
 * `ops` are the row changes of the form so far (the cells of the draft are the places AFTER these changes), `grow` are
 * the lists that take new rows at the export.
 */
export interface Draft {
  slots: MapSlot[];
  props: MapSlot[];
  skip: string[];
  /** Seats of `skip` confirmed never on the form (`CellMap.skipSeen`). */
  skipSeen?: string[];
  /** Old cells the user left as they are (`CellMap.keep`). */
  keep?: string[];
  ops?: RowOp[];
  grow?: string[];
  /** P-178: the user said the ΔΝ may be in the list «Εξοδούχοι» and in a ΔΝ list (`CellMap.dnBoth`). */
  dnBoth?: boolean;
}

/** The result of a trial as the screen needs it here: only the refused cells. */
interface Tried {
  refused: { ref: string; why: string }[];
}

/** The draft a loaded model starts with: the saved map of the same sheet, and the proposals for the other cells. */
export function draftOf(model: Pick<MapModel, 'saved' | 'sheet' | 'props' | 'ops'>): Draft {
  const saved = model.saved && model.saved.sheet === model.sheet ? model.saved : null;
  const slots = saved ? saved.slots : [];
  // a cell of another sheet with the same name (A5) does not hide a proposal of this sheet
  const have = new Set(slots.filter((slot) => !slot.sheet).map((slot) => slot.ref));
  return {
    slots,
    props: model.props.filter((slot) => !slot.sheet && !have.has(slot.ref)),
    skip: model.saved?.skip || [],
    skipSeen: model.saved?.skipSeen || [],
    keep: saved?.keep || [],
    ops: model.ops || [],
    grow: saved?.grow || [],
    dnBoth: saved?.dnBoth === true,
  };
}

/** The draft with new map cells and proposals: a seat that got a cell leaves «not on this form». */
const withCells = (d: Draft, slots: MapSlot[], props: MapSlot[]): Draft => ({
  ...d,
  slots,
  props,
  skip: liveSkip(d.skip, slots),
  skipSeen: (d.skipSeen || []).filter((k) => liveSkip(d.skip, slots).includes(k)),
});

/** Puts `add` into the map and takes the cells `drop` out; a proposal on any of these cells is answered. */
export function applySlots(d: Draft, add: MapSlot[], drop: string[] = [], texts?: Record<string, string>): Draft {
  const refs = [...add.map((slot) => slot.ref), ...drop];
  const slots = putSlots(dropSlots(d.slots, drop), add);
  // PC.2: a combination put on a cell gives its form to the proposals of the same column;
  // PG.2: so does a text cell with the hours or number word of a seat (`texts` = the old texts of the sheet on the screen)
  const props = hoursProps(slots, comboProps(dropSlots(d.props, refs), add), add, texts);
  return withCells(d, slots, props);
}

/** Accepts the proposals of the cells `refs`: they enter the map. */
export function acceptProps(d: Draft, refs: string[]): Draft {
  const accepted = d.props.filter((slot) => !slot.sheet && refs.includes(slot.ref));
  return withCells(d, putSlots(d.slots, accepted), dropSlots(d.props, refs));
}

/**
 * The draft after the user answered the old cells `cells` (the draft as it is saved: a cell of another sheet has `sheet`).
 * A cell of the map takes the place of its proposal; «Μένει όπως είναι» only joins `keep`.
 */
export function withOld(d: Draft, how: OldAnswer, cells: OldCell[], main: string): Draft {
  const { add, keep } = answerOld(how, cells, d.keep, main);
  return add.length ? { ...withCells(d, putSlots(d.slots, add), d.props), keep } : { ...d, keep };
}

/** Rejects the proposals of the cells `refs`. */
export function rejectProps(d: Draft, refs: string[]): Draft {
  return { ...d, props: dropSlots(d.props, refs) };
}

/** Accepts every proposal of the sheet on the screen; the proposals of the other sheets wait. */
export function acceptAll(d: Draft): Draft {
  return withCells(
    d,
    putSlots(
      d.slots,
      d.props.filter((slot) => !slot.sheet),
    ),
    d.props.filter((slot) => slot.sheet),
  );
}

/** «Ναι, άλλαξέ τη»: the list «Εξοδούχοι» of the draft becomes «Εξοδούχοι χωρίς ΔΝ» (P-178). */
export const dnFix = (d: Draft): Draft => ({ ...d, slots: dnToExit(d.slots), dnBoth: false });

/** «Όχι, να είναι και στις δύο»: the ΔΝ stay in both lists and the question is not asked again (P-178). */
export const dnKeep = (d: Draft): Draft => ({ ...d, dnBoth: true });

/** Marks the seats `keys` as «not on this form» (`on`) or takes the mark off. */
export function skipSeats(d: Draft, keys: string[], on: boolean): Draft {
  const skip = on ? [...new Set([...d.skip, ...keys])] : d.skip.filter((k) => !keys.includes(k));
  const skipSeen = (d.skipSeen || []).filter((k) => skip.includes(k));
  return { ...d, skip, skipSeen };
}

/** «Σωστό, δεν μπαίνουν ποτέ»: the seats `keys` of `skip` stay off the form even on days with a person (no warning). */
export function seeSkip(d: Draft, keys: string[]): Draft {
  const seen = [...new Set([...(d.skipSeen || []), ...keys.filter((k) => d.skip.includes(k))])];
  return { ...d, skipSeen: seen };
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

/** The colour of every cell of the draft: old texts (`old`: cells of this sheet), proposals, map cells over them, dead seats over all. */
export function marksOf(svcs: SvcOpt[], d: Draft, old: string[] = []): Record<string, Mark> {
  const own = (slots: MapSlot[], mark: Mark) =>
    slots.filter((slot) => !slot.sheet).map((slot): [string, Mark] => [slot.ref, mark]);
  const orange = old.map((ref): [string, Mark] => [ref, 'old']);
  return Object.fromEntries([
    ...orange,
    ...own(d.props, 'prop'),
    ...own(d.slots, 'ok'),
    ...own(deadSeats(svcs, d.slots), 'bad'),
  ]);
}

/** The place of a list cell among the cells of its state, from 0 (`listRank` of the map cells or of the proposals). */
type RankOf = (slot: { state: string; i: number }) => number;

/**
 * A short text for a cell on the picture: the seat, the place in a state list, or the text for the day.
 * @param rank the place of a list cell with no holes (a list with cells 1 and 3 shows «1» and «2»); without it, `i`
 */
export function shortLabel(slot: MapSlot, svcs: SvcOpt[], date: ISODate, state: AppState, rank?: RankOf): string {
  if (slot.t === 'text') return upper(mapText(slot.text, date, state));
  if (slot.t === 'count' || slot.t === 'back') return '';
  const only = slot.parts?.length === 1 && slot.parts[0];
  const tail =
    slot.parts?.length
      ? only && isOwnPart(only)
        ? ' (' + ownPartName(only, state.ownFields) + ')'
        : ' (συνδυασμός)'
      : slot.part === 'who' || slot.part === 'name'
        ? ''
        : ' (' + PART_SHORT[slot.part] + ')';
  if (slot.t === 'list')
    return listLabel(listKey(slot)).replace(/ \(.*$/, '') + ' ' + ((rank ? rank(slot) : slot.i) + 1) + tail;
  const seat = svcs.flatMap((svc) => svc.seats).find((x) => x.k === slot.k);
  const cadre = cadreServices(state.settings).find((x) => x.value === slot.k);
  return seat ? seat.label + tail : cadre ? cadre.label + tail : '(' + slot.k + ')';
}

/**
 * What every cell of the draft (map cells and proposals) shows on the picture in place of the text of the file.
 * @param d the draft as the sheet on the screen sees it (`seenDraft`)
 * @param show `seats` = the seat of the cell; `day` = the person the cell gets on `date` (in capitals, empty when nobody)
 * @param view the sheet on the screen; without it the sheet of the map
 * @param outs the Εξοδούχοι file: the lists read the state as it is (no services form of a day)
 */
export function valuesOf(
  model: Pick<MapModel, 'phase' | 'sheet' | 'hash'>,
  d: Draft,
  show: Show,
  date: ISODate,
  state: AppState,
  svcs: SvcOpt[],
  view: string = model.sheet,
  outs = false,
): Record<string, string> {
  if (show === 'seats') {
    const inMap = listRank(d.slots);
    const inProps = listRank(d.props);
    return Object.fromEntries(
      [...d.props, ...d.slots]
        .filter((slot) => !slot.sheet)
        .map((slot) => [slot.ref, shortLabel(slot, svcs, date, state, d.slots.includes(slot) ? inMap : inProps)]),
    );
  }
  // with every cell of the map: a list that goes on on another sheet shows the right people here
  const map = {
    id: '',
    kind: 'services' as const,
    phase: model.phase,
    name: '',
    sheet: view,
    hash: model.hash,
    done: true,
    slots: [...d.props, ...d.slots],
  };
  return Object.fromEntries(
    mapValues(outs ? state : stateOn(state, model.phase, date), date, map)
      .filter((cell) => cell.sheet === view)
      .map((cell) => [cell.ref, cell.value == null ? '' : upper(String(cell.value))]),
  );
}

/**
 * Why «Αποθήκευση και χρήση» is still closed, as the user reads it; empty = it is open.
 * @param outs the Εξοδούχοι file: the map needs one name list
 * @param old how many old texts of the form have no answer («N παλιά κείμενα χωρίς απάντηση»)
 */
export function whyNotReady(svcs: SvcOpt[], d: Draft, trial: Tried | null, outs = false, old = 0): string {
  if (!d.slots.length) return 'Ο χάρτης δεν έχει κανένα κελί';
  if (outs && !d.slots.some((slot) => slot.t === 'list')) return 'Ο χάρτης δεν έχει καμία λίστα ονομάτων';
  const dead = deadSeats(svcs, d.slots);
  if (dead.length) return 'Κελιά με θέση που δεν υπάρχει πια: ' + dead.map((slot) => slot.ref).join(', ');
  const check = mapCheck(svcs, d.slots, d.skip);
  if (check.noCell.length) return 'Θέσεις χωρίς κελί: ' + check.noCell.map((svc) => svc.label).join(', ');
  if (dnTwice(d.slots) && !d.dnBoth) return DN_ASK;
  if (old) return oldSay(old);
  if (trial?.refused.length) return 'Κελιά που δεν γράφονται: ' + trial.refused.map((x) => x.ref).join(', ');
  return '';
}
