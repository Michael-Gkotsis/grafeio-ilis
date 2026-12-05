// «Το αρχείο άλλαξε» (template map, step 4a): which row and column of the old form is which row and column of the new one.
//
// Purpose: `alignSheets` compares the sheet of the kept copy with the sheet of the changed file and gives row → row and
//   column → column, plus the rows and columns of the new sheet that have text and are no image of an old one.
//   1. A line (row or column) with a UNIQUE word (a text of 3+ letters that only this line of the old sheet has:
//      «ΘΑΛΑΜΟΦΥΛΑΚΕΣ», «Λοχίες») is found again by it, in the order the lines have on the sheet.
//   2. The lines between two such lines (texts that repeat: «1ο», «06:00», formulas) match only inside the same part
//      of the new sheet, by their texts and in order: they never jump to another service. The part stops at the first
//      line with a unique word that was not found, and at the first new line with a text the old sheet has nowhere
//      (outside the columns where the app writes).
//   3. A line with no fixed text (name rows) keeps its distance from the matched line above it, and only while the new
//      line there has no text outside the cells where the app writes.
// Does NOT: know what a map is (cellMapMove.ts does), read a file, or guess: a line that is not found with certainty
//   has no image.
// Owner layer: core/excel-in (pure).
// Why: the unit changes its form in Excel (the table goes lower, a row or a column is added or deleted) and the sha1 of
//   the file changes; the cells of the map must be found again by the fixed texts around them. A number, an hour or
//   «3ο» is never an identity: «3ο» can be once on the old sheet and tomorrow the third row of another service.
//   Ported from main (#596, src/shared/cellMapMove.ts).
// Covering test: test/cell-map-move.test.ts.
import { upperKey } from '../lib/text';
import { rcRef, refRC } from './cellMapEdit';
import type { HkSheet } from './cellMapHk';

/** A sheet as main reads it: texts of the cells, cells with a formula, cells inside a merge (not its first cell). */
export type MoveSheet = HkSheet;
/** A cell by row and column, both from 1. */
export interface RowCol {
  r: number;
  c: number;
}
/** The result of `alignSheets`: where every row and column of the old sheet is on the new sheet. */
export interface Aligned {
  /** Old row → new row (a row with no certain image is not in the map). */
  rowOf: Map<number, number>;
  /** Old column → new column. */
  colOf: Map<number, number>;
  /** Rows of the new sheet with text that are no image of an old row, ascending. */
  newRows: number[];
  /** The same for columns. */
  newCols: number[];
}

type Axis = 'r' | 'c';
/** A text → how many times a line has it. */
type Sig = Map<string, number>;
/** One fixed text of a sheet: its cell and its normalized text (`=` for a formula). */
interface Token extends RowCol {
  k: string;
}
/** A line of the old sheet → its line on the new sheet. */
type LineMap = Map<number, number>;

/** A text counts as a word when it has a letter. */
export const LETTER = /\p{L}/u;
// a unique text is an identity only when it is a word of 3+ letters: never a formula, a number, an hour or «3ο»
const WORD = /\p{L}[^\p{L}]*\p{L}[^\p{L}]*\p{L}/u;
// a line is found again when the new sheet has at least 6/10 of its texts (the new one may also hold yesterday's names)
const NEED = 0.6;
// above this the sheet is too big to compare: nothing is carried
const MAX_PAIRS = 4e6;

/** A cell text as the comparison reads it: capitals with no accents, single spaces. */
export const normText = (text: string | undefined): string =>
  upperKey(text || '')
    .replace(/\s+/g, ' ')
    .trim();

const ascending = (a: number, b: number) => a - b;
const otherAxis = (by: Axis): Axis => (by === 'r' ? 'c' : 'r');

/** The fixed texts of a sheet, without the cells in `skip`. A formula counts as «a formula is here», not by its result. */
function tokens(sheet: MoveSheet, skip: Set<string>): Token[] {
  const fx = new Set(sheet.fx);
  return [...new Set([...Object.keys(sheet.texts), ...sheet.fx])].flatMap((ref): Token[] => {
    const { r, c } = refRC(ref);
    if (skip.has(ref) || !r) return [];
    const k = fx.has(ref) ? '=' : normText(sheet.texts[ref]);
    return k ? [{ r, c, k }] : [];
  });
}

/** The cells grouped by their row (`by` 'r') or column. */
function groupBy<T extends RowCol>(cells: T[], by: Axis): Map<number, T[]> {
  return cells.reduce((out, cell) => {
    const list = out.get(cell[by]);
    if (list) list.push(cell);
    else out.set(cell[by], [cell]);
    return out;
  }, new Map<number, T[]>());
}

/** The signature of every line: its texts with their counts. With `only`, just those texts. */
function signatures(toks: Token[], by: Axis, only?: Set<string>): Map<number, Sig> {
  const kept = only ? toks.filter((tok) => only.has(tok.k)) : toks;
  return new Map(
    [...groupBy(kept, by)].map(([line, cells]): [number, Sig] => [
      line,
      cells.reduce((sig, tok) => sig.set(tok.k, (sig.get(tok.k) || 0) + 1), new Map<string, number>()),
    ]),
  );
}

/** The words that exactly one line has. */
function uniqueWords(toks: Token[], by: Axis): Set<string> {
  const linesOf = toks.reduce(
    (out, tok) => out.set(tok.k, (out.get(tok.k) || new Set<number>()).add(tok[by])),
    new Map<string, Set<number>>(),
  );
  return new Set([...linesOf].filter(([k, lines]) => WORD.test(k) && lines.size === 1).map(([k]) => k));
}

// a word counts double of a number or an hour
const tokenWeight = (k: string): number => (LETTER.test(k) ? 2 : 1);
const weight = (sig: Sig): number => [...sig].reduce((n, [k, count]) => n + tokenWeight(k) * count, 0);
const common = (a: Sig, b: Sig): number =>
  [...a].reduce((n, [k, count]) => n + tokenWeight(k) * Math.min(count, b.get(k) || 0), 0);

/** The lines of a signature map in order, with their signatures. */
interface Side {
  ids: number[];
  sigs: Sig[];
}
const sideOf = (lines: Map<number, Sig>): Side => {
  const ids = [...lines.keys()].sort(ascending);
  return { ids, sigs: ids.map((id) => lines.get(id) as Sig) };
};

/**
 * The score of every pair (old line i, new line j); 0 = the two lines do not match.
 * @param whole all the texts of every old line: when given, `a` says IF two lines match and `whole` how well
 */
function pairScores(a: Side, b: Side, whole?: Map<number, Sig>): Int32Array {
  const n = a.ids.length;
  const m = b.ids.length;
  const scores = new Int32Array(n * m);
  // hot path: n × m pairs (a sheet of 60 rows × 60 rows is 3600 calls of `common`)
  for (let i = 0; i < n; i++) {
    const need = weight(a.sigs[i]) * NEED;
    const full = whole?.get(a.ids[i]);
    for (let j = 0; j < m; j++) {
      const v = common(a.sigs[i], b.sigs[j]);
      if (v > 0 && v >= need) scores[i * m + j] = full ? common(full, b.sigs[j]) : v;
    }
  }
  return scores;
}

/** `best[i][j]` = the best total score of an order-keeping matching of the old lines from i and the new lines from j. */
function bestTotals(scores: Int32Array, n: number, m: number): Int32Array {
  const best = new Int32Array((n + 1) * (m + 1));
  // hot path: dynamic programming over the same n × m table
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      const v = scores[i * m + j];
      const take = v ? v + best[(i + 1) * (m + 1) + j + 1] : 0;
      best[i * (m + 1) + j] = Math.max(best[(i + 1) * (m + 1) + j], best[i * (m + 1) + j + 1], take);
    }
  }
  return best;
}

/**
 * The best matching that keeps the order (old line → new line). On a tie the first line matches the first.
 * @param whole see `pairScores`: a line with its word AND the texts next to it wins
 */
function matchLines(oldLines: Map<number, Sig>, newLines: Map<number, Sig>, whole?: Map<number, Sig>): LineMap {
  const a = sideOf(oldLines);
  const b = sideOf(newLines);
  const n = a.ids.length;
  const m = b.ids.length;
  const out: LineMap = new Map();
  if (!n || !m || n * m > MAX_PAIRS) return out;
  const scores = pairScores(a, b, whole);
  const best = bestTotals(scores, n, m);
  // hot path: one walk through the table, at most n + m steps
  for (let i = 0, j = 0; i < n && j < m; ) {
    const v = scores[i * m + j];
    const here = best[i * (m + 1) + j];
    if (v && here === v + best[(i + 1) * (m + 1) + j + 1]) {
      out.set(a.ids[i], b.ids[j]);
      i++;
      j++;
    } else if (here === best[(i + 1) * (m + 1) + j]) i++;
    else j++;
  }
  return out;
}

/** The numbers `first`, `first + step`, … (at most `max`), up to the first one for which `ok` is false. */
function runOf(first: number, step: 1 | -1, max: number, ok: (line: number) => boolean): number[] {
  const all = Array.from({ length: Math.max(0, max) }, (_, i) => first + i * step);
  const stop = all.findIndex((line) => !ok(line));
  return stop < 0 ? all : all.slice(0, stop);
}

/**
 * The lines with no text, one by one below every matched line, up to a line with text that did not match (the distance
 * is not certain any more), the next matched line, or a new line that is not free. Above the first matched line they
 * count upward from it.
 * @param last the last old line that counts
 * @param hasText an old line has a fixed text
 * @param isFree the new line `to` may be the image of the old line `from`
 */
function follow(
  last: number,
  hit: LineMap,
  hasText: (line: number) => boolean,
  isFree: (from: number, to: number) => boolean,
): LineMap {
  const anchors = [...hit.keys()].sort(ascending);
  if (!anchors.length) return new Map();
  const image = (anchor: number) => hit.get(anchor) as number;
  const below = anchors.flatMap((anchor, n): [number, number][] => {
    const next = anchors[n + 1];
    const stopOld = next === undefined ? last + 1 : next;
    const stopNew = next === undefined ? Infinity : image(next);
    const to = (line: number) => image(anchor) + (line - anchor);
    const ok = (line: number) => !hasText(line) && to(line) < stopNew && isFree(line, to(line));
    return runOf(anchor + 1, 1, stopOld - anchor - 1, ok).map((line) => [line, to(line)]);
  });
  const first = anchors[0];
  const up = (line: number) => image(first) - (first - line);
  const above = runOf(first - 1, -1, first - 1, (line) => !hasText(line) && up(line) >= 1 && isFree(line, up(line)));
  return new Map([...below, ...above.map((line): [number, number] => [line, up(line)])]);
}

/** What `solveLines` knows about the lines of one axis of the two sheets. */
interface LineCtx {
  other: Axis;
  /** Every old line with text → its signature. */
  all: Map<number, Sig>;
  /** Every old line with a unique word → the signature of its unique words. */
  uniq: Map<number, Sig>;
  /** Every new line with text → its signature. */
  neu: Map<number, Sig>;
  /** The matching of the lines with a unique word. */
  hit: LineMap;
  /** Every text of the old sheet. */
  words: Set<string>;
  /** The cells where the app writes, by old line. */
  mine: Map<number, RowCol[]>;
  /** The texts of the new sheet, by new line. */
  cells: Map<number, Token[]>;
  last: number;
  lastNew: number;
}

function lineCtx(by: Axis, oldToks: Token[], newToks: Token[], data: RowCol[]): LineCtx {
  const all = signatures(oldToks, by);
  const uniq = signatures(oldToks, by, uniqueWords(oldToks, by));
  const neu = signatures(newToks, by);
  return {
    other: otherAxis(by),
    all,
    uniq,
    neu,
    hit: matchLines(uniq, neu, all),
    words: new Set(oldToks.map((tok) => tok.k)),
    mine: groupBy(data, by),
    cells: groupBy(newToks, by),
    last: Math.max(0, ...all.keys(), ...data.map((cell) => cell[by])),
    lastNew: Math.max(0, ...neu.keys()),
  };
}

const pickSigs = (lines: Map<number, Sig>, keys: number[]): Map<number, Sig> =>
  new Map(keys.map((key): [number, Sig] => [key, lines.get(key) as Sig]));

/**
 * The matches of the lines between two matched lines with a unique word (rule 2 of the header).
 * @param from the upper bound [old line, new line]; [0, 0] before the first matched line
 * @param to the lower bound; the new line is Infinity after the last matched line
 * @param across where the lines of the other axis go; null = without the checks that need them
 */
function partMatches(ctx: LineCtx, from: [number, number], to: [number, number], across: LineMap | null): LineMap {
  const [a, imageA] = from;
  const [b, imageB] = to;
  const olds = runOf(a + 1, 1, b - a - 1, (line) => !ctx.uniq.has(line)).filter((line) => ctx.all.has(line));
  if (!olds.length) return new Map();
  const end = Math.min(imageB, ctx.lastNew + 1);
  // the columns (for rows) where the app writes in this part: a text there is no new label
  const own = new Set(
    across
      ? runOf(Math.max(a, 1), 1, b - Math.max(a, 1), () => true).flatMap((line) =>
          (ctx.mine.get(line) || []).map((cell) => across.get(cell[ctx.other])),
        )
      : [],
  );
  const foreign = (line: number) =>
    !!across &&
    (ctx.cells.get(line) || []).some((tok) => LETTER.test(tok.k) && !ctx.words.has(tok.k) && !own.has(tok[ctx.other]));
  const news = runOf(imageA + 1, 1, end - imageA - 1, (line) => !foreign(line)).filter((line) => ctx.neu.has(line));
  return matchLines(pickSigs(ctx.all, olds), pickSigs(ctx.neu, news));
}

/**
 * Where every line of one axis goes.
 * @param across where the lines of the other axis go (columns for rows, rows for columns); null = where every line
 *   WOULD go, without the checks that need the other axis
 */
function solveLines(ctx: LineCtx, across: LineMap | null): LineMap {
  const marks = [...ctx.hit.keys()].sort(ascending);
  const bounds: [number, number][] = [
    [0, 0],
    ...marks.map((line): [number, number] => [line, ctx.hit.get(line) as number]),
    [ctx.last + 1, Infinity],
  ];
  const between = bounds.slice(0, -1).flatMap((from, i) => [...partMatches(ctx, from, bounds[i + 1], across)]);
  const got: LineMap = new Map([...ctx.hit, ...between]);
  const isFree = (from: number, to: number): boolean => {
    if (!across) return true;
    const own = new Set((ctx.mine.get(from) || []).map((cell) => across.get(cell[ctx.other])));
    return (ctx.cells.get(to) || []).every((tok) => own.has(tok[ctx.other]));
  };
  return new Map([...got, ...follow(ctx.last, got, (line) => ctx.all.has(line), isFree)]);
}

/**
 * Row → row and column → column between the two FILES (before the row changes of a map).
 * @param old the sheet of the kept copy
 * @param now the sheet of the changed file
 * @param data the cells where the app writes, in rows of the old file: their texts are no fixed texts
 */
export function alignSheets(old: MoveSheet, now: MoveSheet, data: RowCol[]): Aligned {
  const oldToks = tokens(old, new Set(data.map((cell) => rcRef(cell.r, cell.c))));
  const newToks = tokens(now, new Set());
  const rows = lineCtx('r', oldToks, newToks, data);
  const cols = lineCtx('c', oldToks, newToks, data);
  const rowOf = solveLines(rows, solveLines(cols, null));
  const colOf = solveLines(cols, solveLines(rows, null));
  const fresh = (ctx: LineCtx, images: LineMap) => {
    const taken = new Set(images.values());
    return [...ctx.neu.keys()].filter((line) => !taken.has(line)).sort(ascending);
  };
  return { rowOf, colOf, newRows: fresh(rows, rowOf), newCols: fresh(cols, colOf) };
}
