// The ΗΚΑΙ in the template map («Χάρτης προτύπου», step 3): count cells from the HEADINGS of the form.
//
// Purpose: the user says what a heading of the ΗΚΑΙ form means (`MapHead`: `who` = which rows it counts, `col` = which
//   state, `skip` = not counted) and `crossCells` gives the count cells where a «who» heading meets a «what» heading.
//   `proposeHeads` and `headGuesser` give the headings the app reads with certainty from their words; `askHeads` gives
//   the labels next to answered headings that want an answer; `hkCover` gives the ΗΚΑΙ rows and states with no cell;
//   `hkUnshown` gives the people of a day that no cell of a map counts.
// Does NOT: read or write a file, or write a cell: the cells become slots of the map and
//   main/shared/forms/cellFill.ts writes them. The export never reads the headings.
// Owner layer: core/excel-in (pure).
// Why: an ΗΚΑΙ table has 100 to 200 count cells, so an answer for each cell is too much work and too easy to get wrong.
import { upperKey } from '../lib/text';
//   One heading is to the left of the cell in its row and the other is above it in its column, so the direction of the
//   table (ranks down or ranks across, two tables, two halves side by side) has no effect. Ported from main (#592,
//   src/shared/cellMapHk.ts).
// Covering test: test/cell-map-hk.test.ts.
import type { AppState } from '../model/state';
import type { Settings } from '../model/settings';
import type { ISODate } from '../lib/dates';
import { hkOn } from '../model/settingsAccess';
import { hkRowLabel } from '../model/unit';
import { absKeysOf, hkColLabel, hkColsOf, hkRowList, kolKeysOf } from '../people/hkRows';
import { hkaiClassify } from '../duty/hkaiCount';
import { buildLexicon } from './lexicon';
import { parseEsso, sameEsso } from '../esso/esso';
import { guestRowKey } from '../esso/guestSplit';
import { guestsOn } from '../esso/guests';
import type { GuestEsso } from '../model/documents';
import { DERIVED_COLS, HkEngine, defaultColRule, liveCol, resolveRow, type ColRule, type RowRule } from './hkRules';
import { rcRef, refRC } from './cellMapEdit';
import type { CellMap, MapHead, MapSlot } from './cellMap';

/** The sheet as the screen knows it: the texts of the cells, the cells with a formula, the cells inside a merge (not its first cell), the boxes of single lines. */
export interface HkSheet {
  texts: Record<string, string>;
  fx: string[];
  kids?: string[];
  /** A label of a single line (`lineLabels`) → the box to its right that has a cell look (`cellMapHkLines.ts`). */
  boxes?: Record<string, string>;
}

const LETTER = /\p{L}/u;

/** A label is a cell with a text that has a letter. A number left from the last use of the form is not a label. */
export const isLabel = (text: string | undefined): boolean => !!text && LETTER.test(text);

/** A heading that counts, with its place. */
interface Head {
  ref: string;
  r: number;
  c: number;
  t: 'who' | 'col';
}

/** What `meet` needs of a sheet. `byRow` and `byCol` hold the walls: every label and every heading. */
interface Walls {
  label: Set<string>;
  fx: Set<string>;
  kids: Set<string>;
  byRow: Map<number, number[]>;
  byCol: Map<number, number[]>;
}

const pushTo = (lines: Map<number, number[]>, line: number, at: number) =>
  lines.set(line, [...(lines.get(line) || []), at]);

function wallsOf(sheet: HkSheet, heads: { ref: string }[]): Walls {
  const label = new Set(Object.keys(sheet.texts).filter((ref) => isLabel(sheet.texts[ref])));
  const places = [...new Set([...label, ...heads.map((head) => head.ref)])].map(refRC).filter((at) => at.r > 0);
  const byRow = places.reduce((lines, at) => pushTo(lines, at.r, at.c), new Map<number, number[]>());
  const byCol = places.reduce((lines, at) => pushTo(lines, at.c, at.r), new Map<number, number[]>());
  return { label, fx: new Set(sheet.fx), kids: new Set(sheet.kids || []), byRow, byCol };
}

const between = (line: number[] | undefined, lo: number, hi: number): boolean =>
  !!line && line.some((at) => at > lo && at < hi);

/**
 * The cell where heading `a` (to the left, in the row of the cell) meets heading `b` (above, in the column of the cell).
 * @returns null when the two do not meet (same kind, wrong sides, a wall between a heading and the cell) or the cell
 *   cannot be written (it has a label or a formula, or it is inside a merge)
 */
function meet(a: Head, b: Head, walls: Walls): string | null {
  if (a.t === b.t || b.c <= a.c || a.r <= b.r) return null;
  const ref = rcRef(a.r, b.c);
  if (walls.label.has(ref) || walls.fx.has(ref) || walls.kids.has(ref)) return null;
  const blocked = between(walls.byRow.get(a.r), a.c, b.c) || between(walls.byCol.get(b.c), b.r, a.r);
  return blocked ? null : ref;
}

const counting = (heads: MapHead[]): Head[] =>
  heads.flatMap((head) => {
    const at = refRC(head.ref);
    return head.t !== 'skip' && at.r > 0 ? [{ ref: head.ref, ...at, t: head.t }] : [];
  });

const byPlace = (x: { ref: string }, y: { ref: string }): number => {
  const p = refRC(x.ref);
  const q = refRC(y.ref);
  return p.r - q.r || p.c - q.c;
};

/** A count cell from two headings. `who` and `of` are the cells of the two headings (the screen shows where it came from). */
export interface CrossCell {
  ref: string;
  row: RowRule;
  col: ColRule;
  who: string;
  of: string;
}

/**
 * The count cells the headings give: every cell where a `who` heading and a `col` heading meet, from the top down.
 * Another label between a heading and the cell stops the heading. A `skip` heading gives nothing.
 */
export function crossCells(heads: MapHead[], sheet: HkSheet): CrossCell[] {
  const live = counting(heads);
  const walls = wallsOf(sheet, heads);
  const byRef = new Map(heads.map((head) => [head.ref, head]));
  return live
    .flatMap((a) =>
      live.flatMap((b): CrossCell[] => {
        const ref = meet(a, b, walls);
        const who = byRef.get(a.t === 'who' ? a.ref : b.ref);
        const what = byRef.get(a.t === 'col' ? a.ref : b.ref);
        if (!ref || who?.t !== 'who' || what?.t !== 'col') return [];
        return [{ ref, row: who.row, col: what.col, who: who.ref, of: what.ref }];
      }),
    )
    .sort(byPlace);
}

/** The cells of `crossCells` as slots of a map. */
export const crossSlots = (cells: CrossCell[]): MapSlot[] =>
  cells.map((cell) => ({ ref: cell.ref, t: 'count', row: cell.row, col: cell.col }));

const HEAD_MAX = 60;

/** What the app reads in a label: the rows it counts, or the state. */
export type HeadGuess = { t: 'who'; row: RowRule } | { t: 'col'; col: ColRule };

/** The hosted series a label names: the only one when the label has «ΕΣΣΟ», else the one `parseEsso` reads in it. */
function guestSeriesOf(guests: GuestEsso[], text: string): GuestEsso | null {
  if (!upperKey(text).includes('ΕΣΣΟ')) return null;
  const named = parseEsso(text);
  return guests.length === 1 ? guests[0] : (named && guests.find((g) => sameEsso(g, named))) || null;
}

/**
 * What the app reads with certainty in the text of a label: an ΗΚΑΙ row (also a rank, «Λχίες (ΕΠΟΠ)») or a state.
 * The screen puts it ready in the answer when the user picks the label.
 * @returns a reader of one text; it gives null for a total or «Διαθέσιμοι» (in most forms these are formulas: the user
 *   says them), for a word that reads both as a row and as a state, and for a text longer than 60 characters
 */
export function headGuesser(settings: Settings): (text: string) => HeadGuess | null {
  const guests = guestsOn(settings);
  const lex = buildLexicon({ lists: settings.lists });
  const rows = hkRowList(settings.lists);
  const own = hkColsOf(settings.lists);
  return (text) => {
    if (!isLabel(text) || text.length > HEAD_MAX) return null;
    // «ΔΥΝΑΜΗ» alone over a column is the strength (P-211); «ΔΥΝΑΜΗ ΣΤΕΛΕΧΩΝ» and the like are not read here
    if (upperKey(text).trim() === 'ΔΥΝΑΜΗ') return { t: 'col', col: { t: 'force' } };
    // PF.3: «ΕΣΣΟ» (one hosted series) or «ΕΣΣΟ 2027 Α΄» (the series named) is the guest row, never without guests
    const series = guests && guestSeriesOf(guests, text);
    if (series) return { t: 'who', row: { keys: [guestRowKey(series)] } };
    const row = resolveRow(text, lex.match(text, { kinds: ['hkrow', 'total'] }), { lex, rows, settings }).rule;
    const match = lex.match(text, { kinds: ['hkcol'] });
    const key = match.confidence === 'sure' && match.concept?.startsWith('hkcol:') ? match.concept.slice(6) : '';
    const col = key && !(DERIVED_COLS as readonly string[]).includes(key) ? defaultColRule(key, own) : null;
    if (row && !col) return { t: 'who', row };
    return col && !row ? { t: 'col', col } : null;
  };
}

/**
 * The headings the app proposes for a sheet: the labels `headGuesser` reads, but only the ones that give at least one
 * cell. So a title that reads like a state is not proposed. The user accepts them; nothing is written before that.
 */
export function proposeHeads(sheet: HkSheet, settings: Settings): MapHead[] {
  const guess = headGuesser(settings);
  const found = Object.entries(sheet.texts).flatMap(([ref, text]): MapHead[] => {
    const read = guess(text);
    return read ? [{ ref, ...read }] : [];
  });
  const used = new Set(crossCells(found, sheet).flatMap((cell) => [cell.who, cell.of]));
  return found.filter((head) => used.has(head.ref));
}

/** A label that wants an answer: with kind `t` it would give the cells `cells`. */
export interface HeadAsk {
  ref: string;
  t: 'who' | 'col';
  cells: string[];
}

/**
 * The labels that want an answer: a label in the same row or column as an answered heading that would give cells if it
 * had the same kind. Example: the column «ΚΑΡΑΝΤΙΝΑ» between state columns. Without an answer its cells would stay
 * empty and nobody would know; the user says what it counts, or «not counted».
 */
export function askHeads(heads: MapHead[], sheet: HkSheet): HeadAsk[] {
  const live = counting(heads);
  const walls = wallsOf(sheet, heads);
  const answered = new Set(heads.map((head) => head.ref));
  const asKind = (ref: string, t: 'who' | 'col'): HeadAsk | null => {
    const at = refRC(ref);
    if (!live.some((head) => head.t === t && (head.r === at.r || head.c === at.c))) return null;
    const self: Head = { ref, ...at, t };
    const cells = live.flatMap((head) => meet(self, head, walls) || meet(head, self, walls) || []);
    return cells.length ? { ref, t, cells } : null;
  };
  return [...walls.label]
    .filter((ref) => !answered.has(ref) && refRC(ref).r > 0)
    .flatMap((ref) => asKind(ref, 'who') || asKind(ref, 'col') || [])
    .sort(byPlace);
}

/** True when a cell with rule `col` shows the state `key`. A state inside a total («Σύνολο απόντων») is shown. */
const shows = (col: ColRule, key: string): boolean => {
  if (col.t === 'state') return col.keys.includes(key);
  return col.t === 'sum' && col.of.some((part) => shows(part, key));
};

/** The start of a `CellMap.skip` key of an ΗΚΑΙ map for a row the user said is not on the form. */
export const ROW_SKIP = 'row:';
/** The start of a `CellMap.skip` key of an ΗΚΑΙ map for a state the user said is not on the form. */
export const COL_SKIP = 'col:';

/** The ΗΚΑΙ rows and states that have no cell in a map, with the name the user reads. */
export interface HkCover {
  rows: { key: string; label: string }[];
  cols: { key: string; label: string }[];
}

type CountSlot = MapSlot & { t: 'count' };
const countSlots = (slots: MapSlot[]): CountSlot[] => slots.filter((slot): slot is CountSlot => slot.t === 'count');

/**
 * The ΗΚΑΙ rows and states of the unit that no count cell counts and the user did not answer «not on this form» for
 * (`skip`). The screen asks for them before «Αποθήκευση και χρήση».
 */
export function hkCover(settings: Settings, slots: MapSlot[], skip: string[]): HkCover {
  const no = new Set(skip);
  const counts = countSlots(slots);
  const cols = counts.map((slot) => liveCol(slot.col, hkColsOf(settings.lists)));
  const rows = hkRowList(settings.lists).filter(
    (key) => !no.has(ROW_SKIP + key) && !counts.some((slot) => slot.row.keys.includes(key)),
  );
  const states = [...kolKeysOf(settings.lists), ...absKeysOf(settings.lists)].filter(
    (key) => key !== 'bl' && !no.has(COL_SKIP + key) && !cols.some((col) => shows(col, key)),
  );
  return {
    rows: rows.map((key) => ({ key, label: hkRowLabel(key, settings) })),
    cols: states.map((key) => ({ key, label: hkColLabel(key, settings.lists) })),
  };
}

/** People a map does not count, by row and by state, with the name the user reads and how many. */
export interface HkUnshown {
  rows: { key: string; label: string; n: number }[];
  states: { key: string; label: string; n: number }[];
}

const tally = (pairs: [string, number][]): [string, number][] => [
  ...pairs.reduce((sum, [key, n]) => sum.set(key, (sum.get(key) || 0) + n), new Map<string, number>()),
];

/**
 * The people of day `date` that the map does not count: `rows` = people of a row no cell counts; `states` = people in a
 * state that no cell of their row shows (they stay only in the strength). Numbers with no names count too (cadre numbers
 * of the settings, hand-written cells).
 * @decision the export says this always, also when the user answered «not on this form»: a person the form does not
 *   count makes the sums of the form wrong, and the user must know it on the day it happens.
 */
export function hkUnshown(s: AppState, date: ISODate, map: CellMap): HkUnshown {
  const settings = s.settings;
  const own = hkColsOf(settings.lists);
  const counts = countSlots(map.slots).map((slot) => ({ row: slot.row, col: liveCol(slot.col, own) }));
  const prov = hkOn(settings, 'prov') ? settings.hkai?.prov || {} : {};
  const engine = new HkEngine(
    hkaiClassify(s, date),
    buildLexicon({ lists: settings.lists }),
    prov,
    counts.map((cell) => cell.row),
  );
  const named = engine.cls.who.map((who) => ({ who, mine: counts.filter((cell) => engine.matches(cell.row, who)) }));
  // a number with no name is counted only by a cell with no limit of origin, rank or kind (as the engine counts it)
  const plain = counts.filter((cell) => !cell.row.origins && !cell.row.ranks && !cell.row.who);
  const plainOf = (row: string) => plain.filter((cell) => cell.row.keys.includes(row));
  const rows: [string, number][] = [
    ...named.flatMap((x): [string, number][] => (x.mine.length ? [] : [[x.who.row, 1]])),
    ...Object.entries(engine.cls.fixed).filter(([row, n]) => n > 0 && !plainOf(row).length),
  ];
  const states: [string, number][] = [
    ...named.flatMap((x): [string, number][] => {
      const col = x.who.col;
      return col != null && x.mine.length && !x.mine.some((cell) => shows(cell.col, col)) ? [[col, 1]] : [];
    }),
    ...Object.entries(engine.cls.manual).flatMap(([row, byCol]) => {
      const mine = plainOf(row);
      return Object.entries(byCol).filter(
        ([key, n]) => n > 0 && key !== 'bl' && mine.length > 0 && !mine.some((cell) => shows(cell.col, key)),
      );
    }),
  ];
  return {
    rows: tally(rows).map(([key, n]) => ({ key, label: hkRowLabel(key, settings), n })),
    states: tally(states).map(([key, n]) => ({ key, label: hkColLabel(key, settings.lists), n })),
  };
}
