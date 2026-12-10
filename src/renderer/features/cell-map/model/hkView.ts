// What the screen «Χάρτης…» of an ΗΚΑΙ form shows for a draft, and the pure changes of that draft.
//
// Purpose: `hkView` gives everything the body draws for a draft (map cells, cross cells, yellow cells, labels that want
//   an answer, what is missing, why the save is closed); `hkMarks` and `hkValues` give the colour and the number of every
//   cell on the picture; `withHead`, `withOwn`, `backToHeads`, `withAllProps`, `withSkip` are the changes of the draft;
//   `hkReq` is what main needs to try or save it.
// Does NOT: hold React state (useHkMap.ts does), talk to main, or find cells (core/excel-in/cellMapHk.ts and
//   cellMapHkDraft.ts do).
// Owner layer: renderer/features/cell-map. Imports core only.
// Why: ported from main (#594, src/renderer/screens/cellMapHk.ts); the view logic is kept apart from the markup so it is
//   tested without a DOM. Before the first cell everything is missing, so the screen does not list it as «missing».
// Covering test: test/cell-map-hk-screen.test.ts.
import type { AppState } from '../../../../core/model/state';
import type { Settings } from '../../../../core/model/settings';
import type { ISODate } from '../../../../core/lib/dates';
import { upper } from '../../../../core/lib/text';
import { mapValues, type MapHead, type MapSlot, type RowOp } from '../../../../core/excel-in/cellMap';
import { dropSlots, putSlots, type MapModel } from '../../../../core/excel-in/cellMapEdit';
import {
  askHeads,
  crossCells,
  type CrossCell,
  type HeadAsk,
  type HkCover,
  type HkSheet,
} from '../../../../core/excel-in/cellMapHk';
import { hkCoverShown, hkPropCells, hkSlots, hkWhyNot, type HkDraft } from '../../../../core/excel-in/cellMapHkDraft';
import { hkLines } from '../../../../core/excel-in/cellMapHkLines';
import type { Mark } from './draft';

type Model = Pick<MapModel, 'texts' | 'fx' | 'kids' | 'boxes'>;

/** The sheet of a loaded model as the ΗΚΑΙ rules read it. */
export const sheetOf = (model: Model): HkSheet => ({
  texts: model.texts,
  fx: model.fx,
  kids: model.kids,
  boxes: model.boxes,
});

/** «1 κελί» / «N κελιά». */
export const cellsText = (n: number): string => (n === 1 ? '1 κελί' : n + ' κελιά');

/** The text of a cell in quotes (cut to 40 characters); the cell name when it has no text. */
export const quote = (model: Pick<MapModel, 'texts'>, ref: string): string =>
  '«' + (model.texts[ref] || ref).slice(0, 40) + '»';

/** Everything the body draws for a draft. */
export interface HkView {
  sheet: HkSheet;
  /** The cells of the map. */
  slots: MapSlot[];
  /** The cross cells of the answered headings. */
  cross: CrossCell[];
  /** The yellow cells: what the open proposals would add, and the single lines the app reads (`lines`). */
  propCells: CrossCell[];
  /** The yellow cells of single lines («ΤΙΜΩΡΗΜΕΝΟΙ: 3»): a part of `propCells`. */
  lines: CrossCell[];
  /** The labels that want an answer. */
  ask: HeadAsk[];
  /** Rows and states with no cell, also counting the yellow cells. */
  cover: HkCover;
  /** The map has a count cell or a yellow cell: before that the screen does not list what is missing. */
  started: boolean;
  /** How many rows and states are missing (0 before the first cell). */
  left: number;
  /** Why «Αποθήκευση και χρήση» is closed; empty = open. */
  why: string;
}

/**
 * The view of the draft `d`.
 * @param props the headings the app proposes and the user did not answer yet
 * @param refused cells the last trial did not write
 * @param old how many old texts of the form have no answer
 */
export function hkView(
  model: Model,
  settings: Settings,
  d: HkDraft,
  props: MapHead[],
  refused?: { ref: string }[],
  old = 0,
): HkView {
  const sheet = sheetOf(model);
  const slots = hkSlots(d, sheet);
  const lines = hkLines(d, props, sheet, settings);
  const propCells = [...hkPropCells(d, props, sheet), ...lines];
  const cover = hkCoverShown(d, props, sheet, settings, lines);
  const started = propCells.length > 0 || slots.some((slot) => slot.t === 'count');
  return {
    sheet,
    slots,
    cross: crossCells(d.heads, sheet),
    propCells,
    lines,
    ask: askHeads(d.heads, sheet),
    cover,
    started,
    left: started ? cover.rows.length + cover.cols.length : 0,
    why: hkWhyNot(d, sheet, settings, refused, old),
  };
}

/**
 * The colour of every cell: yellow proposals, green map cells over them, red asked labels, blue answered headings.
 * @param backProps the back page proposals of this sheet (step 5c)
 * @param old the old texts of the form with no answer on this sheet (orange, under every other colour)
 */
export function hkMarks(
  view: HkView,
  d: HkDraft,
  props: MapHead[],
  backProps: MapSlot[] = [],
  old: string[] = [],
): Record<string, Mark> {
  const mark = (refs: { ref: string }[], m: Mark) => refs.map((x): [string, Mark] => [x.ref, m]);
  return Object.fromEntries([
    ...old.map((ref): [string, Mark] => [ref, 'old']),
    ...mark(backProps, 'prop'),
    ...mark(view.propCells, 'prop'),
    ...mark(props, 'prop'),
    ...mark(view.slots, 'ok'),
    ...mark(view.ask, 'bad'),
    ...mark(d.heads, 'head'),
  ]);
}

/** What the map cells and the yellow cells show on the picture: the number of the day `date` (or the text). */
export function hkValues(
  model: Model & Pick<MapModel, 'sheet' | 'hash'>,
  d: HkDraft,
  props: MapHead[],
  date: ISODate,
  state: AppState,
): Record<string, string> {
  const sheet = sheetOf(model);
  const yellow = [...hkPropCells(d, props, sheet), ...hkLines(d, props, sheet, state.settings)].map(
    (cell): MapSlot => ({ ref: cell.ref, t: 'count', row: cell.row, col: cell.col }),
  );
  const map = {
    id: '',
    kind: 'hkai' as const,
    name: '',
    sheet: model.sheet,
    hash: model.hash,
    done: true,
    slots: [...yellow, ...hkSlots(d, sheet)],
  };
  return Object.fromEntries(
    mapValues(state, date, map).map((cell) => [cell.ref, cell.value == null ? '' : upper(String(cell.value))]),
  );
}

/** The draft with the label `ref` as the heading `head` (null = no heading); a cell said one by one there goes away. */
export const withHead = (d: HkDraft, ref: string, head: MapHead | null): HkDraft => ({
  ...d,
  heads: [...d.heads.filter((h) => h.ref !== ref), ...(head ? [head] : [])],
  own: dropSlots(d.own, [ref]),
});

/**
 * The draft with cells said one by one: `add` enter the map (they stop being headings or taken out), `drop` leave it
 * (a cross cell there stays out, a heading there goes away).
 */
export function withOwn(d: HkDraft, add: MapSlot[], drop: string[]): HkDraft {
  const refs = [...add.map((slot) => slot.ref), ...drop];
  const stillOff = d.off.filter((ref) => !add.some((slot) => slot.ref === ref));
  return {
    ...d,
    heads: d.heads.filter((h) => !refs.includes(h.ref)),
    own: putSlots(dropSlots(d.own, drop), add),
    off: [...new Set([...stillOff, ...drop])],
  };
}

/** The draft with the cells `refs` as their headings give them again. */
export const backToHeads = (d: HkDraft, refs: string[]): HkDraft => ({
  ...d,
  own: dropSlots(d.own, refs),
  off: d.off.filter((ref) => !refs.includes(ref)),
});

/** The draft with every proposal `props` accepted, and the cells of single lines `lines` said one by one. */
export const withAllProps = (d: HkDraft, props: MapHead[], lines: CrossCell[] = []): HkDraft => ({
  ...d,
  heads: [...d.heads, ...props.filter((head) => !d.heads.some((h) => h.ref === head.ref))],
  own: putSlots(
    d.own,
    lines.map((cell): MapSlot => ({ ref: cell.ref, t: 'count', row: cell.row, col: cell.col })),
  ),
});

/** The draft with the rows and states `keys` as «not on this form»; null = ask about all of them again. */
export const withSkip = (d: HkDraft, keys: string[] | null): HkDraft => ({
  ...d,
  skip: keys ? [...new Set([...d.skip, ...keys])] : [],
});

/**
 * What main needs to try or save the draft `d` of the loaded model.
 * @param ops the new rows and columns of the draft («Πρόσθεσε στο έντυπο»): the cells count the places after them
 * @param side the cells of the other sheets of the file (step 5c), with the name of their sheet
 */
export const hkReq = (
  file: string | undefined,
  model: Model & Pick<MapModel, 'sheet' | 'phase'>,
  d: HkDraft,
  ops: RowOp[] = [],
  side: MapSlot[] = [],
) => ({
  ...(file ? { file } : {}),
  sheet: model.sheet,
  phase: model.phase,
  slots: [...hkSlots(d, sheetOf(model)), ...side],
  skip: d.skip,
  ...(d.keep?.length ? { keep: d.keep } : {}),
  heads: d.heads,
  ...(ops.length ? { ops } : {}),
});
