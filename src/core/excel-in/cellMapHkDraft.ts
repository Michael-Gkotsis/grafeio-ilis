// The draft of an ΗΚΑΙ template map on the screen «Χάρτης…» (step 3b of the template map), and the words it shows.
//
// Purpose: `HkDraft` is what the user has said so far: answered headings, cells answered one by one (`own`: a count in a
//   «label: number» form, a text with the day), cross cells taken out (`off`), rows and states «not on this form» (`skip`)
//   and whether an empty count writes 0 (`zero`). `hkSlots` gives the map cells of a draft, `hkDraftOf` the draft of a
//   saved map, `hkPropCells` the cells the open proposals would add, `hkCoverShown` / `hkPrune` / `hkWhyNot` what is
//   missing and why «Αποθήκευση και χρήση» is closed, `leftGuess` a ready answer for an empty cell next to a label the
//   app reads. `hkShift` / `shiftHeads` = the draft and the proposals follow a new row or column (step 4b). `COL_PICKS`,
//   `pickOfCol`, `colOfPick`, `colText`, `rowText` are the choices and words of the screen.
// Does NOT: hold React state (renderer/features/cell-map does), read or write a file, or find the cross cells
//   (cellMapHk.ts does).
// Owner layer: core/excel-in (pure).
// Why: the screen logic is kept apart from the markup so it is tested without a DOM. A row or state that gets a cell
//   leaves `skip`: when the cell goes away later, the screen asks again. Ported from main (#594, src/shared/cellMapHk.ts).
// Covering test: test/cell-map-hk-screen.test.ts.
import type { Settings } from '../model/settings';
import { hkRowLabel } from '../model/unit';
import { guestKeyLabel } from '../esso/guestSplit';
import { absKeysOf, hkColLabel, hkColsOf, hkRowList, kolKeysOf } from '../people/hkRows';
import { defaultColRule, liveCol, type ColRule, type RowRule } from './hkRules';
import { rcRef, refAfter, refRC, shiftSlots, type Shift } from './cellMapShift';
import type { CellMap, MapHead, MapSlot } from './cellMap';
import { BACK_SHORT, BACK_SKIP, isBackItem } from './cellMapBack';
import { oldSay } from './cellMapOld';
import { hkDouble } from './cellMapHkDouble';
import {
  COL_SKIP,
  ROW_SKIP,
  askHeads,
  crossCells,
  crossSlots,
  headGuesser,
  hkCover,
  isLabel,
  type CrossCell,
  type HkCover,
  type HkSheet,
} from './cellMapHk';

/** What the user has said so far on the screen «Χάρτης…» of an ΗΚΑΙ form. */
export interface HkDraft {
  /** The answered headings. */
  heads: MapHead[];
  /** Cells answered one by one; such a cell wins over a cross cell at the same place. */
  own: MapSlot[];
  /** Cross cells the user took out of the map. */
  off: string[];
  /** Keys of rows (`row:`) and states (`col:`) the user said are not on this form. */
  skip: string[];
  /** A count with nobody writes 0 (else the cell stays empty). */
  zero: boolean;
  /** Old cells of the form the user left as they are (`CellMap.keep`, every sheet). */
  keep?: string[];
}

/** The draft of a file with no map. */
export const HK_DRAFT0: HkDraft = { heads: [], own: [], off: [], skip: [], zero: false };

const plainSlot = (slot: MapSlot, zero: boolean): MapSlot =>
  slot.t === 'count'
    ? { ref: slot.ref, t: 'count', row: slot.row, col: slot.col, ...(zero ? { zero: true } : {}) }
    : slot;

/** The map cells of a draft: the cross cells of its headings (not the ones taken out), then the cells said one by one. */
export function hkSlots(d: HkDraft, sheet: HkSheet): MapSlot[] {
  const mine = new Set(d.own.map((slot) => slot.ref));
  const off = new Set(d.off);
  const cross = crossSlots(crossCells(d.heads, sheet)).filter((slot) => !mine.has(slot.ref) && !off.has(slot.ref));
  return [...cross, ...d.own].map((slot) => plainSlot(slot, d.zero));
}

const sameRule = (a: MapSlot, b: MapSlot): boolean =>
  a.t === 'count' && b.t === 'count' && JSON.stringify([a.row, a.col]) === JSON.stringify([b.row, b.col]);

/**
 * The draft of a saved map: a cell its headings do not give (or give with another rule) was said one by one; a cross
 * cell that is missing was taken out.
 * @param saved the saved map of this sheet, or null
 */
export function hkDraftOf(saved: CellMap | null, sheet: HkSheet): HkDraft {
  if (!saved) return HK_DRAFT0;
  const heads = saved.heads || [];
  const cross = new Map(crossSlots(crossCells(heads, sheet)).map((slot) => [slot.ref, slot]));
  const slots = saved.slots.filter((slot) => !slot.sheet);
  const have = new Set(slots.map((slot) => slot.ref));
  const counts = slots.filter((slot) => slot.t === 'count');
  const own = slots.filter((slot) => {
    const fromHeads = cross.get(slot.ref);
    return !fromHeads || !sameRule(fromHeads, slot);
  });
  return {
    heads,
    own: own.map((slot) => plainSlot(slot, false)),
    off: [...cross.keys()].filter((ref) => !have.has(ref)),
    skip: saved.skip || [],
    zero: counts.length > 0 && counts.every((slot) => slot.t === 'count' && slot.zero === true),
    ...(saved.keep?.length ? { keep: saved.keep } : {}),
  };
}

/** The headings after a new row or column (or its undo): each follows its row and column; one whose line went is out. */
export function shiftHeads(heads: MapHead[], op: Shift): MapHead[] {
  return heads.flatMap((head): MapHead[] => {
    const ref = refAfter(op, head.ref);
    if (ref == null) return [];
    return [ref === head.ref ? head : { ...head, ref }];
  });
}

/**
 * «Πρόσθεσε στο έντυπο» (step 4b): the draft after a new row or column, or after its undo. The headings, the cells said
 * one by one and the cells taken out follow their rows and columns.
 */
export function hkShift(d: HkDraft, op: Shift): HkDraft {
  return {
    ...d,
    heads: shiftHeads(d.heads, op),
    own: shiftSlots(d.own, op),
    off: d.off.flatMap((ref) => refAfter(op, ref) || []),
  };
}

/** The yellow cells: what the proposals `props` the user did not answer yet would add to the map. */
export function hkPropCells(d: HkDraft, props: MapHead[], sheet: HkSheet): CrossCell[] {
  const done = new Set(d.heads.map((head) => head.ref));
  const open = props.filter((head) => !done.has(head.ref));
  if (!open.length) return [];
  const have = new Set([...hkSlots(d, sheet).map((slot) => slot.ref), ...d.off]);
  return crossCells([...d.heads, ...open], sheet).filter((cell) => !have.has(cell.ref));
}

/** The `skip` keys of everything a cover says is missing. */
export const coverKeys = (cover: HkCover): string[] => [
  ...cover.rows.map((row) => ROW_SKIP + row.key),
  ...cover.cols.map((col) => COL_SKIP + col.key),
];

/**
 * The draft without the `skip` keys of rows and states that have a cell now. Returns `d` itself when nothing changes.
 * The «not on this form» keys of the back page (step 5c, `BACK_SKIP`) stay: the screen keeps them itself.
 */
export function hkPrune(d: HkDraft, sheet: HkSheet, settings: Settings): HkDraft {
  if (!d.skip.length) return d;
  const open = new Set(coverKeys(hkCover(settings, hkSlots(d, sheet), [])));
  const skip = d.skip.filter((key) => open.has(key) || key.startsWith(BACK_SKIP));
  return skip.length === d.skip.length ? d : { ...d, skip };
}

/** What would be missing if the user also accepted the open proposals (`lines` = the yellow cells of single lines): the screen does not call a yellow cell «missing». */
export function hkCoverShown(
  d: HkDraft,
  props: MapHead[],
  sheet: HkSheet,
  settings: Settings,
  lines: CrossCell[] = [],
): HkCover {
  return hkCover(settings, [...hkSlots(d, sheet), ...crossSlots([...hkPropCells(d, props, sheet), ...lines])], d.skip);
}

/** The names of the rows, states and back page items behind `skip` keys, as the screen shows them. */
export function skipLabels(skip: string[], settings: Settings): string[] {
  return skip.map((key) => {
    const back = key.startsWith(BACK_SKIP) ? key.slice(BACK_SKIP.length) : '';
    if (isBackItem(back)) return BACK_SHORT[back] + ' (πίσω σελίδα)';
    if (key.startsWith(ROW_SKIP)) return hkRowLabel(key.slice(ROW_SKIP.length), settings);
    if (key.startsWith(COL_SKIP)) return hkColLabel(key.slice(COL_SKIP.length), settings.lists);
    return key;
  });
}

/**
 * Why «Αποθήκευση και χρήση» is still closed, as the user reads it; empty = it is open.
 * @param refused cells the last trial did not write
 * @param old how many old texts of the form have no answer (cellMapOld.ts): «N παλιά κείμενα χωρίς απάντηση»
 */
export function hkWhyNot(
  d: HkDraft,
  sheet: HkSheet,
  settings: Settings,
  refused: { ref: string }[] = [],
  old = 0,
): string {
  const slots = hkSlots(d, sheet);
  if (!slots.length) return 'Ο χάρτης δεν έχει κανένα κελί';
  const ask = askHeads(d.heads, sheet);
  if (ask.length) {
    const names = ask.slice(0, 4).map((a) => '«' + (sheet.texts[a.ref] || a.ref) + '»');
    return 'Επικεφαλίδες που θέλουν απάντηση: ' + names.join(', ') + (ask.length > 4 ? '…' : '');
  }
  const cover = hkCover(settings, slots, d.skip);
  const left = [...cover.rows, ...cover.cols];
  if (left.length) {
    return (
      'Χωρίς κελί: ' +
      left
        .slice(0, 4)
        .map((x) => x.label)
        .join(', ') +
      (left.length > 4 ? '…' : '')
    );
  }
  const twice = hkDouble(slots, settings)[0];
  if (twice)
    return (
      'Η ίδια κατηγορία μετριέται σε δύο γραμμές: ' + twice.label + ' (' + twice.refs.join(', ') + '). Βγάλε τη μία.'
    );
  if (old) return oldSay(old);
  if (refused.length) return 'Κελιά που δεν γράφονται: ' + refused.map((x) => x.ref).join(', ');
  return '';
}

/** A ready answer for an empty cell: the label it was read from, the rows and (when the label is a state) the state. */
export interface LeftGuess {
  ref: string;
  text: string;
  row: RowRule;
  col: ColRule | null;
}

/**
 * A cell outside a table («ΣΕ ΥΠΗΡΕΣΙΑ: 3»): the nearest label to its left in the same row (up to 6 columns) and what
 * the app reads there with certainty. The user sees the answer and confirms or changes it.
 * @returns null when there is no label, or the app does not read it with certainty
 */
export function leftGuess(ref: string, sheet: HkSheet, settings: Settings): LeftGuess | null {
  const { r, c } = refRC(ref);
  if (!r) return null;
  const near = Array.from({ length: Math.min(6, c - 1) }, (_, i) => rcRef(r, c - 1 - i));
  const at = near.find((cell) => isLabel(sheet.texts[cell]));
  if (!at) return null;
  const text = sheet.texts[at];
  const guess = headGuesser(settings)(text);
  if (!guess) return null;
  return guess.t === 'col'
    ? { ref: at, text, row: { keys: hkRowList(settings.lists) }, col: guess.col }
    : { ref: at, text, row: guess.row, col: null };
}

/** The choices of «what it counts» on the screen. `svc` (the men of a service, cellMapHkSvc.ts) has its own place in the list. */
export type ColPick = 'states' | 'placed' | 'attached' | 'force' | 'prov' | 'sumK' | 'sumA' | 'avail' | 'svc';

/** The choices of «what it counts», in the order the screen lists them. */
export const COL_PICKS: { value: ColPick; label: string }[] = [
  { value: 'states', label: 'Όσους είναι σε κατάσταση (διάλεξε από κάτω)' },
  { value: 'placed', label: 'Τοποθετημένοι (η δύναμη χωρίς τους προσκολλημένους)' },
  { value: 'attached', label: 'Προσκολλημένοι' },
  { value: 'force', label: 'Σύνολο δύναμης' },
  { value: 'prov', label: 'Προβλέπονται από τη σύνθεση' },
  { value: 'sumK', label: 'Σύνολο κωλυομένων' },
  { value: 'sumA', label: 'Σύνολο απόντων' },
  { value: 'avail', label: 'Διαθέσιμοι (δύναμη μείον απόντες)' },
];

const wholeOf = (col: ColRule, keys: string[], other: string[]): boolean =>
  col.t === 'state' &&
  keys.every((key) => key === 'bl' || col.keys.includes(key)) &&
  !col.keys.some((key) => other.includes(key));

/** The choice that gives this rule: a state rule with a whole group is the total of the group. */
export function pickOfCol(col: ColRule, settings: Settings): ColPick {
  const kol = kolKeysOf(settings.lists);
  const abs = absKeysOf(settings.lists);
  const live = liveCol(col, hkColsOf(settings.lists));
  if (wholeOf(live, kol, abs)) return 'sumK';
  if (wholeOf(live, abs, kol)) return 'sumA';
  const own = col.t === 'placed' || col.t === 'attached' || col.t === 'force' || col.t === 'prov' || col.t === 'avail';
  return own ? col.t : 'states';
}

/**
 * The rule of a choice.
 * @param keys the states the user ticked, used only for `states`
 * @returns null when `states` has no state
 */
export function colOfPick(pick: ColPick, keys: string[], settings: Settings): ColRule | null {
  if (pick === 'states' || pick === 'svc') return keys.length ? { t: 'state', keys } : null;
  return pick === 'force' ? { t: 'force' } : defaultColRule(pick, hkColsOf(settings.lists));
}

/** What a state rule counts, in words. */
export function colText(col: ColRule, settings: Settings): string {
  const pick = pickOfCol(col, settings);
  const known = COL_PICKS.find((x) => x.value === pick);
  if (pick !== 'states' && known) return known.label.replace(/ \(.*$/, '');
  if (col.t === 'state') return col.keys.map((key) => hkColLabel(key, settings.lists)).join(' + ');
  if (col.t === 'sum') return col.of.map((part) => colText(part, settings)).join(' + ');
  return 'Πόστο: ' + (col.t === 'post' ? col.posts.join(', ') : '');
}

/** Whom a row rule counts, in words. */
export function rowText(row: RowRule, settings: Settings): string {
  const all = hkRowList(settings.lists);
  const everyone = row.keys.length >= all.length && all.every((key) => row.keys.includes(key));
  const names = everyone ? 'Όλοι' : row.keys.map((key) => guestKeyLabel(key) ?? hkRowLabel(key, settings)).join(' + ');
  const tail = [
    row.who === 'cadre' ? 'μόνο στελέχη' : row.who === 'soldier' ? 'μόνο στρατιώτες' : '',
    row.origins ? 'προέλευση ' + row.origins.map((o) => o.replace(/^origin:/, '')).join('/') : '',
    row.ranks ? 'βαθμός ' + row.ranks.map((o) => o.replace(/^rank:/, '')).join('/') : '',
  ].filter(Boolean);
  return names + (tail.length ? ' (' + tail.join(', ') + ')' : '');
}
