// Old texts of a unit's form («Παλιά κείμενα στο έντυπο»): cells of the form that the template map does not write.
//
// Purpose: `oldCells` finds the cells of the sheets that are not map cells and hold something that changes from day to
//   day (a name, a date, an hour, a number of 5+ digits, a word of a penalty or leave kind in a row with a list or seat
//   cell), each with the proposal of the app (cellMapOldProp.ts); `oldKeep`, `oldAccept`, `oldBlank` are the answers of the
//   user as map changes (`CellMap.keep`, the map cells); `oldSay` and `oldWarning` are the texts of the save gate and of the
//   export. The names and words are built once (cellMapOldIndex.ts, re-exported here).
// Does NOT: read or write a file, draw anything, or decide for the user: a cell with no answer only asks.
// Owner layer: core/excel-in (pure).
// Why: the export writes ONLY the map cells, so the names of an earlier day, old weapon numbers or «ΜΕΤΑΒΟΛΕΣ ΤΗΣ
//   16/12/2026» stayed on the paper while the map said «complete» (P-074, P-080, P-095; @decision Michael 6/12). It is one
//   pass over the texts of a sheet; the sets of names are built once, so a unit with 1000 soldiers stays cheap.
// Covering test: test/cell-map-old.test.ts.
import { upperKey } from '../lib/text';
import type { MapSlot, RowOp } from './cellMapTypes';
import { copyInfo, refRC } from './cellMapShift';
import { oldPeople, oldKey, type OldIndex, type OldSheet, BIG_NUMBER, HOUR, hasDate } from './cellMapOldIndex';
import { oldKeeps, oldProposal, signerName } from './cellMapOldProp';
import { seenProposal, type SeenValue } from './cellMapSeen';
import { besideList, otherName, penaltyLine, weekdays } from './cellMapOther';

export { oldIndex, oldKey, type OldIndex, type OldSheet } from './cellMapOldIndex';

/** Why a cell is old: the kind of thing it holds. */
export type OldWhy =
  | 'name'
  | 'date'
  | 'hour'
  | 'number'
  | 'word'
  | 'copy'
  | 'num'
  | 'unit'
  | 'beside'
  | 'other'
  | 'day';

/** The words of every `OldWhy`, for the summary box. */
export const OLD_WHY: Record<OldWhy, string> = {
  name: 'όνομα στρατιώτη ή στελέχους',
  date: 'ημερομηνία',
  hour: 'ώρα',
  number: 'μεγάλος αριθμός (όπλου, τηλεφώνου, ΑΣΜ)',
  word: 'λέξη ποινής ή άδειας',
  copy: 'κείμενο που αντιγράφηκε με τη γραμμή',
  num: 'αριθμός στον πίνακα των αριθμών',
  unit: 'μονάδα ή υπογραφή που άλλαξε στις ρυθμίσεις',
  beside: 'κείμενο δίπλα σε κελί λίστας',
  other: 'όνομα ή ποινή άλλης μονάδας',
  day: 'ημέρα της εβδομάδας',
};

/** A cell of the form with something of another day, with the proposal of the app. */
export interface OldCell {
  /** The sheet name. The map cell has `sheet` only when this is not the sheet of the map. */
  sheet: string;
  ref: string;
  /** The key of `CellMap.keep`: `ref` on the sheet of the map, `sheet!ref` on another sheet. */
  key: string;
  text: string;
  why: OldWhy;
  /** What the app suggests: a map cell (a text cell with no text = «Άδειο κελί»). */
  prop: MapSlot;
  /** The proposal is «Μένει όπως είναι» (a fixed name: a permanent seat, a signature); `prop` is then «Άδειο κελί». */
  keep?: true;
  /** PR 2.15: the name is the permanent person of a post: «Μόνιμη θέση…» makes the cell the seat of that post (`oldPerm`). */
  perm?: MapSlot;
}

/** What `oldCells` needs to know about the map. */
export interface OldMap {
  /** The sheet of the map. */
  main: string;
  /** The cells of the map, of every sheet. */
  slots: MapSlot[];
  /** `CellMap.keep`. */
  keep?: string[];
  /**
   * The row changes of the map (the places of `slots` are after them). The texts of the rows a «new service» copy made
   * (`CopyOp.times` or `svc`) that the map does not write are old cells too (P-152).
   */
  ops?: RowOp[];
  /** An ΗΚΑΙ map: «ΛΟΧΙΑΣ ΥΠΗΡΕΣΙΑΣ: …» becomes an item of the back page. */
  kind?: 'hkai' | 'services' | 'outs';
  /**
   * P-213: the unit texts that changed since the map was saved (`seenChanges`). A cell with the old text in it is an old
   * cell (`unit`); the proposal is the same text with the word of the map in its place.
   */
  seen?: SeenValue[];
}

/** The key of `CellMap.keep` for a cell of `sheet`. */
export const keepKey = (sheet: string, main: string, ref: string): string => (sheet === main ? ref : sheet + '!' + ref);

/** What a cell holds that changes from day to day, or null. The order: a name, a date, an hour, a number, a word. */
function whyOld(
  text: string,
  index: OldIndex,
  wordOk: boolean,
  label: string,
  inCounts = false,
  dayOk = false,
): OldWhy | null {
  if (oldPeople(text, index).length) return 'name';
  // PR 2.15: another unit's officer or penalty, and the weekday of the day the form was written (only one weekday on the sheet);
  // a name typed in the signature settings (the unit's own commander, often not a person of the app) is not another unit's
  if ((otherName(text) && !signerName(text, index)) || penaltyLine(text, index)) return 'other';
  if (hasDate(text)) return 'date';
  if (dayOk && weekdays(text).length) return 'day';
  // an hour with no «ΕΞΟΔ» / «ΕΠΙΣΤΡ» in front is a fixed label of the form («14:00-16:00»), not the hours of a day
  if (HOUR.test(text) && /ΕΞΟΔ|ΕΠΙΣΤΡ/.test(upperKey(text) + ' ' + label)) return 'hour';
  if (BIG_NUMBER.test(text)) return 'number';
  if (wordOk && index.words.has(oldKey(text))) return 'word';
  // ΗΚΑΙ: a small number (140, 4) in a row or column of the count table that the map does not write is an old count (P-211)
  return inCounts && PLAIN_NUMBER.test(text.trim()) ? 'num' : null;
}

/** A number of 1 to 4 digits and nothing else (the 5+ digit ones are `BIG_NUMBER`). */
const PLAIN_NUMBER = /^\d{1,4}$/;

/** A proposal that is a text (a date, an hour) also gets the words for the unit and the signers that changed (P-213). */
const withUnit = (prop: MapSlot, seen?: SeenValue[]): MapSlot =>
  prop.t === 'text' && prop.text && seen?.length ? { ...prop, text: seenProposal(prop.text, seen) ?? prop.text } : prop;

/** Row → the map cells of the sheet in it, and row → the texts of the row left to right: one pass for both. */
function rowFacts(sheet: OldSheet, own: MapSlot[]) {
  const slots = new Map<number, MapSlot[]>();
  for (const slot of own) {
    const { r } = refRC(slot.ref);
    slots.set(r, [...(slots.get(r) || []), slot]);
  }
  const texts = new Map<number, [number, string][]>();
  for (const [ref, text] of Object.entries(sheet.texts)) {
    const { r, c } = refRC(ref);
    texts.set(r, [...(texts.get(r) || []), [c, text]]);
  }
  for (const row of texts.values()) row.sort((a, b) => a[0] - b[0]);
  return { slots, texts };
}

/** The texts of the row to the left of column `c`: what the row is about. */
const rowLabel = (row: [number, string][], c: number): string =>
  row
    .filter(([col]) => col < c)
    .map(([, text]) => upperKey(text))
    .join(' ');

const byPlace = (a: string, b: string): number => refRC(a).r - refRC(b).r || refRC(a).c - refRC(b).c;

/** The old cells of one sheet, top to bottom and left to right, so a name below a list takes the row after the one above. */
function oldOf(sheet: OldSheet, map: OldMap, index: OldIndex, taken: Set<string>): OldCell[] {
  const keep = new Set(map.keep || []);
  const asked = new Set([...copyInfo(map.ops || [])].filter(([, info]) => info.ask).map(([row]) => row));
  const own = map.slots.filter((slot) => (slot.sheet || map.main) === sheet.name);
  const skip = new Set([...sheet.fx, ...(sheet.kids || [])]);
  const facts = rowFacts(sheet, own);
  const placed = new Map(own.map((slot) => [slot.ref, slot]));
  // the highest list number of every state and column: a proposal takes the next one
  const top = new Map<string, number>();
  for (const slot of map.slots)
    if (slot.t === 'list')
      top.set(slot.state + '|' + slot.part, Math.max(top.get(slot.state + '|' + slot.part) ?? -1, slot.i));
  // the rows and columns that hold a count cell of the map: only there a plain number is a count of another day
  const countAt = own.filter((slot) => slot.t === 'count').map((slot) => refRC(slot.ref));
  const countRows = new Set(map.kind === 'hkai' ? countAt.map((at) => at.r) : []);
  const countCols = new Set(map.kind === 'hkai' ? countAt.map((at) => at.c) : []);
  const ctx = {
    index,
    facts,
    hkai: map.kind === 'hkai',
    slotAt: (ref: string) => placed.get(ref),
    nextI: (state: string, part: string) => {
      const next = (top.get(state + '|' + part) ?? -1) + 1;
      top.set(state + '|' + part, next);
      return next;
    },
  };
  const found: OldCell[] = [];
  // weekday names in a row of headings («ΔΕΥ ΤΡΙ ΤΕΤ…») are part of the form; one weekday is the day it was written
  const dayOk = new Set(Object.values(sheet.texts).flatMap(weekdays)).size === 1;
  for (const ref of Object.keys(sheet.texts).sort(byPlace)) {
    const key = keepKey(sheet.name, map.main, ref);
    if (skip.has(ref) || taken.has(sheet.name + '!' + ref) || keep.has(key)) continue;
    const text = sheet.texts[ref];
    const { r, c } = refRC(ref);
    const wordOk = (facts.slots.get(r) || []).some(
      (slot) => (slot.t === 'list' || slot.t === 'seat') && refRC(slot.ref).c < c,
    );
    const unit = map.seen?.length ? seenProposal(text, map.seen) : null;
    const why =
      whyOld(text, index, wordOk, rowLabel(facts.texts.get(r) || [], c), countRows.has(r) || countCols.has(c), dayOk) ||
      (sheet.name === map.main && asked.has(r) ? 'copy' : unit != null ? 'unit' : null) ||
      (/\p{L}/u.test(text) && besideList(facts.slots.get(r) || [], c) ? 'beside' : null);
    if (!why) continue;
    const at = { ref, ...(sheet.name === map.main ? {} : { sheet: sheet.name }) };
    if (why === 'unit') {
      found.push({ sheet: sheet.name, ref, key, text, why, prop: { ...at, t: 'text', text: unit || '' } });
      continue;
    }
    if (why === 'copy' || why === 'beside') {
      // a text a copy brought along, or one beside a list cell: the proposal is «Άδειο κελί»; the better ones come with the copy (cellMapCopy.ts)
      found.push({ sheet: sheet.name, ref, key, text, why, prop: oldBlank({ ref, sheet: sheet.name }, map.main) });
      continue;
    }
    const prop = withUnit(oldProposal(at, text, why, ctx), map.seen);
    if (prop.t === 'list' || prop.t === 'seat') placed.set(ref, prop);
    // a fixed name stays: the signature, the permanent seats; a post only when no seat or list fits it better
    const fixed =
      why === 'name' &&
      prop.t !== 'back' &&
      (oldKeeps(at, text, ctx) || (prop.t === 'text' && !prop.text && oldKeeps(at, text, ctx, true)));
    const perm = why === 'name' ? index.perms.get(oldKey(text)) : undefined;
    found.push({
      sheet: sheet.name,
      ref,
      key,
      text,
      why,
      prop: fixed ? oldBlank({ ref, sheet: sheet.name }, map.main) : prop,
      ...(fixed ? { keep: true as const } : {}),
      ...(perm ? { perm: { ...at, t: 'seat' as const, k: perm.k, part: perm.part } } : {}),
    });
  }
  return found;
}

/**
 * The old cells of `sheets` that still have no answer: not a map cell, not in `keep`, not a formula, not inside a merge
 * (but its first cell may be), not empty, and holding a name of a soldier, a deleted soldier or a cadre member, a date, an
 * hour, a number of 5 or more digits (of 1 to 4 digits too, in an ΗΚΑΙ, in a row or column with a count cell), or (only in a row that has a list or seat cell to its left) a penalty or leave kind.
 * @param sheets the sheets as the screen or the export sees them, after the row changes of the map
 * @param index the names and words of the state (`oldIndex`), built once
 */
export function oldCells(sheets: OldSheet[], map: OldMap, index: OldIndex): OldCell[] {
  const taken = new Set(map.slots.map((slot) => (slot.sheet || map.main) + '!' + slot.ref));
  return sheets.flatMap((sheet) => oldOf(sheet, map, index, taken));
}

/** `CellMap.keep` with the keys of `cells` added: «Μένει όπως είναι». */
export const oldKeep = (keep: string[] | undefined, cells: OldCell[]): string[] => [
  ...new Set([...(keep || []), ...cells.map((cell) => cell.key)]),
];

/** The map cells of the proposals of `cells`: «Δέξου τις προτάσεις» (a cell whose proposal is «Μένει όπως είναι» has none). */
export const oldAccept = (cells: OldCell[]): MapSlot[] => cells.filter((cell) => !cell.keep).map((cell) => cell.prop);

/** «Μόνιμη θέση…»: the seat cells of the old cells that have a permanent post; a cell with none is left out. */
export const oldPerm = (cells: OldCell[]): MapSlot[] => cells.flatMap((cell) => (cell.perm ? [cell.perm] : []));

/** The cell of `cell` as «Άδειο κελί»: a text cell with no text. */
export const oldBlank = (cell: Pick<OldCell, 'ref' | 'sheet'>, main: string): MapSlot => ({
  ref: cell.ref,
  ...(cell.sheet === main ? {} : { sheet: cell.sheet }),
  t: 'text',
  text: '',
});

/** The line of the save gate: «N παλιά κείμενα χωρίς απάντηση»; empty when none is left. */
export const oldSay = (n: number): string =>
  n === 0 ? '' : n === 1 ? '1 παλιό κείμενο χωρίς απάντηση' : n + ' παλιά κείμενα χωρίς απάντηση';

/** The warning of `oldWarning` starts like this: the export shows it once for each form and day (PR 2.15). */
const OLD_START =
  /^Το έντυπο έχει (1 κελί|\d+ κελιά) με (ονόματα ή αριθμούς άλλης μέρας|κείμενα που αντιγράφηκαν με γραμμές)/;

/** True when a warning of an export is the one of `oldWarning`. */
export const oldWarned = (warning: string): boolean => OLD_START.test(warning);

const cut = (text: string): string => (text.length > 20 ? text.slice(0, 20) + '…' : text);

/**
 * The warning of the export for a map saved before the old cells existed: how many cells hold something of another day
 * and the first 5 as examples.
 * @param cells the old cells of the filled form (not map cells, not in `keep`)
 * @param main the sheet of the map: a cell of another sheet shows the sheet name
 * @returns '' when there is none
 */
export function oldWarning(cells: OldCell[], main: string): string {
  if (!cells.length) return '';
  const at = (cell: OldCell) =>
    cell.ref + (cell.sheet === main ? '' : ' («' + cell.sheet + '»)') + ' ' + cut(cell.text);
  return (
    'Το έντυπο έχει ' +
    (cells.length === 1 ? '1 κελί' : cells.length + ' κελιά') +
    (cells.every((cell) => cell.why === 'copy')
      ? ' με κείμενα που αντιγράφηκαν με γραμμές που δεν είναι στον χάρτη: '
      : ' με ονόματα ή αριθμούς άλλης μέρας που δεν είναι στον χάρτη: ') +
    cells.slice(0, 5).map(at).join(', ') +
    (cells.length > 5 ? '…' : '') +
    '. Θα βγουν όπως είναι.'
  );
}
