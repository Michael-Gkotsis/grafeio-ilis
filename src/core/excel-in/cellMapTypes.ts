// The shapes of the template map («Χάρτης προτύπου»).
//
// Purpose: the checked map (`CellMap`), its cells (`MapSlot`), the parts of a person a cell can hold (`SEAT_PARTS`,
//   `LIST_PARTS`), the row changes of the form (`RowOp`, `GrowOp`) with their limits, the answered headings of an ΗΚΑΙ
//   (`MapHead`) and the value of a cell (`SlotValue`).
// Does NOT: read a map from the settings (cellMapRead.ts) or give the value of a cell (cellMap.ts). No logic past the
//   three small part checks.
// Owner layer: core/excel-in (pure).
// Why: cellMap.ts passed the size limit with the name lists and the back page of step 5. The shapes are apart so that
//   the reader (cellMapRead.ts), the values (cellMap.ts) and the back page (cellMapBack.ts) share them with no import
//   cycle; cellMap.ts re-exports them, so importers keep their path.
// Covering test: test/cell-map.test.ts.
import type { Phase } from '../model/duty';
import type { BackItem } from './cellMapBackItems';
import { MORE_PARTS, isMorePart, type MorePart, type MultiFields } from './cellMapLists';

export type { MultiFields };
import type { ColRule, RowRule } from './hkRules';

/**
 * The parts of a person a seat cell can hold. `who` = rank + full name, `name` = full name, `whoSpec` = rank, the
 * specialty in parentheses, full name («ΣΤΡ (ΤΘ) ΜΟΥΡΤΟΣ ΦΙΛΙΠΠΟΣ»), `wpn` = the weapon number, `bed` / `locker` = the places of the κάτοψη (cellMapBeds.ts). The last seven are also
 * columns of a name list (`MORE_PARTS`); an empty value empties the cell.
 */
export const SEAT_PARTS = [
  'who',
  'name',
  'last',
  'first',
  'rank',
  'whoSpec',
  'wpn',
  'spec',
  'phone',
  'asm',
  'si',
  'father',
  'bed',
  'locker',
] as const;
/**
 * One of `SEAT_PARTS`, or `own`: the part a combination of own fields only keeps in memory (stage 3c). `own` is not in
 * `SEAT_PARTS`, so no check takes such a cell for a rank or a name; it is never stored (`part: 'combo'`).
 */
export type SeatPart = (typeof SEAT_PARTS)[number] | 'own';
/**
 * The columns of a name list: the first five parts of a seat, the more columns of step 5 (cellMapLists.ts) and the two
 * seat parts a list got later (`wpn`, `whoSpec`). The rest of `SEAT_PARTS` are in `MORE_PARTS` already.
 */
export const LIST_PARTS = [...SEAT_PARTS.slice(0, 5), ...MORE_PARTS, 'whoSpec', 'wpn'] as const;
/** One of `LIST_PARTS`. */
export type ListPart = SeatPart | MorePart;
/** True for a part a seat cell can hold. */
export const isSeatPart = (value: unknown): value is SeatPart => (SEAT_PARTS as readonly unknown[]).includes(value);
/** True for a column a list cell can hold. */
export const isListPart = (value: unknown): value is ListPart => isSeatPart(value) || isMorePart(value);
/**
 * The parts a COMBINATION cell can join (PC.2): a seat, cadre or list cell with `parts` writes these parts of the person in
 * the order and form the user chose. All are also columns of a name list (`ListPart`).
 */
export const COMBO_PARTS = [
  'rank',
  'spec',
  'last',
  'first',
  'father',
  'asm',
  'phone',
  'wpn',
  'room',
  'si',
  'bed',
  'locker',
] as const;
/** One of `COMBO_PARTS`. */
export type FixedPart = (typeof COMBO_PARTS)[number];
/** An own field of the card as a part of a combination: `of:<OwnField.id>` (stage 3c). */
export type OwnPart = `of:${string}`;
/** A part of a combination: a fixed part or an own field. */
export type ComboPart = FixedPart | OwnPart;
/** True for an own field part. */
export const isOwnPart = (value: unknown): value is OwnPart =>
  typeof value === 'string' && value.startsWith('of:') && value.length > 3 && value.length <= 83;
/** True for a part a combination can join. */
export const isComboPart = (value: unknown): value is ComboPart =>
  (COMBO_PARTS as readonly unknown[]).includes(value) || isOwnPart(value);
/**
 * What makes cells one column: the part, and for an `own` cell also its fields (two own fields are two columns).
 */
export const columnKey = (cell: { part: string; parts?: ComboPart[] }): string =>
  cell.part === 'own' ? 'own:' + (cell.parts || []).join(',') : cell.part;
/**
 * The optional fields of a combination cell (PC.2, additive). `parts` = the parts in order; `fmt` = the form, `{1}` is the
 * first part (`comboFmts`, `fillFmt` of core/reports/combo.ts; missing = the first ready form); `init` = the first name as an
 * initial («Α.»). A cell that has them also keeps `part` (the part that gives the cell its place in the checks); a stored map
 * has `part: 'combo'`, which a version before PC.2 cannot read, so it does not use the map (cellMapCombo.ts).
 */
export interface ComboFields {
  parts?: ComboPart[];
  fmt?: string;
  init?: true;
  /** PG.2: the cell is written in bold letters (only a cell with `parts`; an older version refuses such a map). */
  bold?: true;
}
/** True for a column with a name in it: only these count for the question «does a person have a cell?». */
export const isNamePart = (part: ListPart): boolean =>
  part === 'who' || part === 'name' || part === 'last' || part === 'first' || part === 'whoSpec';

/**
 * The optional fields of a text cell that holds seat words (PC.2, additive): `k` = the seat the words (`{svc}`, `{hours}`…)
 * speak about; `hf` = how the shifts are written (`hoursForms` in cellMapHours.ts: a ready form `h1`…`h6`, or an own form
 * with `{αρχή}` and `{τέλος}`); `hs` = the text between two shifts of an own form; `hn` = only the shifts that start in the
 * duty day (before the change hour of the next day).
 */
export interface HoursFields {
  k?: string;
  hf?: string;
  hs?: string;
  hn?: true;
}

/**
 * One cell of a map. `ref` is an A1 reference («E10»); `sheet` only when the cell is on another sheet than the map's.
 * A count cell is empty when the count is 0, unless `zero` asks for a written 0. A text cell may hold the words of
 * `MAP_WORDS`; a text cell with no text empties the cell (a fixed text of the form that is not right). A list cell is
 * person number `i` (from 0) of the name list `state` (cellMapLists.ts: a state «st:NOS», the outs or the stayers of the
 * day «out:OUT» / «out:STAY», only the ΔΝ «out:DN», the outs without ΔΝ «out:EXIT», a room «room:3»; PC.3: `more` = more
 * sources after `state`, one list of many states, cellMapMulti.ts); `part` = what it writes of the person, and the cells with the same `i`
 * are the row of one person (one column for each part). A back cell takes something from the back page of the ΗΚΑΙ
 * (step 5c, cellMapBack.ts): a section of the day's changes (one cell = all its lines, several cells = one text line
 * in each, `i` from top to bottom) or a single item; main gives its value (main/shared/forms/cellBack.ts).
 */
export type MapSlot = { ref: string; sheet?: string } & (
  | { t: 'count'; row: RowRule; col: ColRule; zero?: boolean }
  | ({ t: 'seat'; k: string; part: SeatPart } & ComboFields) // `k` = `cd:<serviceId>`: the cadre member on that duty of the day
  | ({ t: 'text'; text: string } & HoursFields)
  | ({ t: 'list'; state: string; i: number; part: ListPart } & ComboFields & MultiFields)
  | { t: 'back'; item: BackItem; i: number }
);

/**
 * One row change of the form, in the order the user made it; rows count from 1, as they are after the changes before it.
 * `del` = the rows `r`…`r+n-1` go. `copy` = a copy of the rows `r`…`r+n-1` (look, merges, texts) goes below row `to`
 * (`to` 0 = above the first row; never between the copied rows).
 * @decision Michael 4/12 18:32: a form must take new duties and state lists, and lose a duty it had fixed.
 */
export type RowOp = { t: 'del'; r: number; n: number } | CopyOp | GrowOp | HideOp;
/**
 * A copy of the rows `r`…`r+n-1` below row `to`. Two additive fields (P-152; a map without them reads as before):
 * `times` = the copy is made that many times, one block directly below the other (1…`MAX_GROW`; `n * times` new rows, ONE
 * undo); `svc` = the service (`SvcOpt.value`) the new rows are made for: at the export the new rows are hidden on a day
 * the service has no seats. A copy with `times` or `svc` is a «new service» copy: the texts it copied must be answered
 * (cellMapOld.ts), a copy of an older map is not asked.
 */
export type CopyOp = { t: 'copy'; r: number; n: number; to: number; times?: number; svc?: string };
/**
 * `hide` (P-200): the rows `r`…`r+n-1` (as they are after the changes before it) are NOT deleted: the export hides them on a
 * day when the service `svc` (`SvcOpt.value`) has no seats, like the rows of a copy made for a service. No row moves. A
 * version that does not know `hide` does not use the map (its reader refuses the change), so it never prints the rows of a
 * service that stopped.
 */
export type HideOp = { t: 'hide'; r: number; n: number; svc: string };
/** How many new rows a copy makes. */
export const copyAdds = (op: CopyOp): number => op.n * (op.times || 1);
/**
 * «Πρόσθεσε στο έντυπο» of the ΗΚΑΙ (step 4b): `row` = `n` new rows directly below the rows `r`…`r+n-1`, `col` = `n` new
 * columns directly right of the columns `c`…`c+n-1`. The new lines are like the old ones: look, merges and their
 * formulas written for the new place; texts and numbers are NOT copied. The formulas of the sheet that count the old
 * line count the new one too (main/shared/forms/cellGrow.ts). `put` = the texts the user gave the new line (its title):
 * a cell AFTER the change → the text, stored as typed.
 * @decision Michael 4/12: a form must be extendable; the change is in the map, the unit's file never changes.
 */
export type GrowOp =
  | { t: 'row'; r: number; n: number; put?: [string, string][] }
  | { t: 'col'; c: number; n: number; put?: [string, string][] };
/** The most row changes a map may hold. */
export const MAX_OPS = 60;
/** The most rows one row change may delete or copy. */
export const MAX_OP_ROWS = 200;
/** The most new rows or columns of one `row` / `col` change. */
export const MAX_GROW = 8;
/** The most texts one `row` / `col` change may hold. */
export const MAX_PUT = 12;
/** The longest text of a `row` / `col` change, in characters. */
export const MAX_PUT_TEXT = 120;

/**
 * A heading of an ΗΚΑΙ form the user answered on the screen «Χάρτης…» (step 3, cellMapHk.ts): `who` = the rows it
 * counts, `col` = the state it counts, `skip` = it is not counted. The screen makes the count cells from them; the
 * export writes only `slots` and never reads the headings.
 */
export type MapHead = { ref: string } & ({ t: 'who'; row: RowRule } | { t: 'col'; col: ColRule } | { t: 'skip' });

/**
 * A checked template map. `hash` = sha1 of the file it was made for: another file, or the same file after a change,
 * is not filled with it. `done` = the user answered for every cell; a map that is not done writes nothing.
 * `skip` = the seats the user said are not on this form: the export does not warn about them (an ΗΚΑΙ map keeps the
 * rows and states with that answer here, keys `row:…` / `col:…`). `skipSeen` = the seats of `skip` the user confirmed are
 * not on this form EVEN on days they have a person («Σωστό, δεν μπαίνουν ποτέ»): only the others give the P-151 warning
 * (a map without it reads as before: every skipped seat with a person warns).
 * `ops` = the row changes of the form; the cells of `slots` are the places after them. `heads` = see `MapHead`.
 * `kind` = the form: 'services' (one map per phase), 'hkai', and from step 5b 'outs' = the Εξοδούχοι file of the unit
 * (lists and texts; no phase). `keep` = the cells of the form with an old text (a name, a date, a number of another day) that
 * the user said «Μένει όπως είναι»: keys `ref` on the sheet of the map, `sheet!ref` on another sheet (cellMapOld.ts; a
 * map without it is read as before: the export only warns). `grow` = the lists that take new rows when the day has more people than rows (step 5):
 * the export puts the missing rows into the output copy, directly below the last row of the list and like it
 * (main/shared/forms/cellListGrow.ts); without it the export says how many people did not fit.
 * `copies` = the sha1 (hex) of the files that «Αποθήκευση αντιγράφου ως…» made from the file of this map (P-180): the copy is
 * the same form under any file name, so `priorMaps` finds this map for it (additive; an older version ignores it).
 * `dnBoth` (P-178) = the user said the ΔΝ may be in the list «Εξοδούχοι» (`out:OUT`) and in a ΔΝ list (`out:DN`) of the same
 * form: the question «Θες Εξοδούχοι χωρίς ΔΝ;» is not asked again and the export does not warn. `seen` (P-213) = the unit
 * lines, the unit name and the signers as they were when the map was saved (`MapSeen`); the export warns when they changed.
 * Both are additive: an older version ignores them.
 */
export interface CellMap {
  id: string;
  kind: 'hkai' | 'services' | 'outs';
  phase?: Phase;
  name: string;
  sheet: string;
  hash: string;
  done: boolean;
  slots: MapSlot[];
  skip?: string[];
  skipSeen?: string[];
  keep?: string[];
  ops?: RowOp[];
  heads?: MapHead[];
  grow?: string[];
  copies?: string[];
  dnBoth?: true;
  seen?: MapSeen;
}

/**
 * The unit texts of the settings at the time a map was saved (P-213): the three unit lines (`Settings.unit`), `unitName`,
 * and the two signers. The export compares them with the settings of today (cellMapSeen.ts).
 */
export interface MapSeen {
  unit: string[];
  unitName: string;
  commander: string;
  sergeant: string;
}

/** The value of one map cell. `null` empties the cell. */
export interface SlotValue {
  sheet: string;
  ref: string;
  value: string | number | null;
  /** PG.2: the cell takes bold letters when it holds a value (a combination with `bold`). */
  bold?: true;
}
