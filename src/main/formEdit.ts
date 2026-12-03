// Changes the STRUCTURE of the services list of ANOTHER unit in the copy that comes out: blocks that are no longer on the form
// are deleted (rows and merges), duties of the app that the file lacks are added where asked, with the look (frames, colours,
// letters, merges) of an existing block. The unit's file never changes on disk: only the copy.
// Purpose: `restructureSvc` runs the plan and reads the result again; it also gives the translation of the keys «word#N»
//   (the occurrence number changes), the new row of every old row and a warning for everything it could not do safely.
// Does NOT: know any particular form: the blocks come from the detection (`detectSvc`), the look is copied from rows of the
//   same sheet. When it is not safe (a sheet with tables or drawings, formulas inside the rows that go) nothing changes.
// Owner layer: main (architecture). Why: ported from main (src/main/formEdit.ts, #395). Called by tplLists.ts when the
//   mapping has show:'remove' or add.
// Covering test: test/form-edit.test.ts, test/form-edit-weird.test.ts.
import { Workbook, colName, copyLook, pullStarts, rowHasFormula, type Sheet } from './shared/excel/xlsx';
import { modelOfBuffer } from './bookModel';
import { Grid, type SheetModel } from '../core/excel-in/sheetModel';
import { svcKeyOf, type SvcBlock, type SvcSheet } from '../core/excel-in/unitLists';
import { normGreek } from '../core/lib/text';

export type { AddSvc, RestructureIn, Restructured, RestructureFail } from './formEditTypes';
import type { AddSvc, RestructureFail, RestructureIn, Restructured } from './formEditTypes';

const nk = (s: string) =>
  normGreek(s)
    .replace(/[^\p{L}\d/ ]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const SHIFTS = ['Φ', 'Κ', 'Ν', 'Π'];
const TABLES = 'Το φύλλο έχει πίνακες, σχέδια ή σχόλια του Excel: δεν αλλάζει η δομή του εντύπου (μόνο γεμίζει).';
const UNREAD = 'Το έντυπο μετά την αλλαγή δεν διαβάστηκε όπως περιμέναμε: η δομή του δεν αλλάζει.';
type M = { c1: number; r1: number; c2: number; r2: number };
const rowMerges = (ws: Sheet, r1: number): M[] => ws.merges().filter((m) => m.r1 === r1 && m.r2 === r1);

/** The look of row `src1` (from 1) on row `dst1`, with the merges inside the row `ms` instead of the ones that came with the template. */
function cloneRow(ws: Sheet, src1: number, dst1: number, ms: M[]): void {
  copyLook(ws, src1, dst1);
  for (const m of rowMerges(ws, dst1)) ws.removeMerge(m);
  for (const m of ms) ws.addMerge(colName(m.c1) + dst1 + (m.c2 > m.c1 ? ':' + colName(m.c2) + dst1 : ''));
}

/** 0-based: first row, last row with content, last row that belongs to the block (with the separator under it). */
interface Ext {
  top: number;
  last: number;
  bottom: number;
}
function extents(det: SvcSheet, g: Grid): Ext[] {
  const n = det.blocks.length;
  const top = (b: SvcBlock) => (b.rows.length ? b.rows[0].r : b.r);
  const L = det.cols.label.c;
  return det.blocks.map((b, i) => {
    const t = top(b);
    let last = b.rows.length ? b.rows[b.rows.length - 1].r : b.r;
    const m = L != null ? g.mergeOf(b.r, L) : null;
    if (m && m.r1 === b.r) last = Math.max(last, Math.min(m.r2, det.end - 1));
    return { top: t, last, bottom: i + 1 < n ? Math.max(last, top(det.blocks[i + 1]) - 1) : last };
  });
}

/** A duty to add, placed: `at` = the row it follows (0-based), `k` = its rows, `like` = index of the block to copy, `pos` = place in the order. */
interface Ins {
  add: AddSvc;
  at: number;
  k: number;
  like: number;
  pos: number;
  order: number;
}
interface Ctx {
  ws: Sheet;
  wb: Workbook;
  sheet: SheetModel;
  det: SvcSheet;
  ex: Ext[];
  L: number;
  done: { at: number; k: number }[];
}
/** Rows of one number of a new block: a list in a state 1, a replaced block `per` (stack), else `per` only when the file has a shift column. */
const perOf = (det: SvcSheet, a: AddSvc): number =>
  a.state ? 1 : a.stack ? Math.max(1, a.per) : a.per > 1 && det.cols.shift.c != null ? a.per : 1;
/** The row (from 0) of the first file → its place now (from 0), while the rows of `done` are in. */
const curOf = (done: Ctx['done'], r0: number) => r0 + done.reduce((s, d) => s + (d.at < r0 + 1 ? d.k : 0), 0);

/** Where each duty goes; a duty whose «after» block is not in the file gets a warning and is left out. */
function placeAdds(det: SvcSheet, ex: Ext[], o: RestructureIn, warnings: string[]): Ins[] {
  const n = det.blocks.length;
  const idx = new Map(det.blocks.map((b, i) => [svcKeyOf(b), i] as const));
  const out: Ins[] = [];
  for (const [order, a] of o.add.entries()) {
    const like = idx.get(a.like) ?? 0;
    const k = Math.max(1, a.nums * perOf(det, a));
    if (a.after === '^') {
      out.push({ add: a, at: ex[0].top, k, like, pos: -1, order });
      continue;
    }
    const ai = a.after === '' ? n - 1 : idx.get(a.after);
    if (ai == null) {
      warnings.push('Η υπηρεσία «' + a.label + '» δεν μπήκε: δεν βρέθηκε το μπλοκ μετά το οποίο ζητήθηκε.');
      continue;
    }
    out.push({ add: a, at: ex[ai].last + 1, k, like, pos: ai + 0.5, order });
  }
  return out;
}

/** The rows that go: the whole block (with the separator under it). A block with formulas in its rows stays, with a warning. */
function markRemovals(ws: Sheet, det: SvcSheet, ex: Ext[], removeIdx: number[], warnings: string[]) {
  const gone = new Set<number>();
  const goneBlocks = new Set<number>();
  for (const i of removeIdx) {
    const a = ex[i].top;
    const b = ex[i].last;
    let hasF = false;
    for (let r = a; r <= b; r++) if (rowHasFormula(ws, r + 1)) hasF = true;
    if (hasF) {
      warnings.push(
        'Το μπλοκ «' + det.blocks[i].label + '» δεν βγήκε από το έντυπο: έχει τύπους μέσα στις γραμμές του.',
      );
      continue;
    }
    for (let r = a; r <= b; r++) gone.add(r);
    goneBlocks.add(i);
  }
  return { gone, goneBlocks };
}

/** The vertical merges of the block that is copied (the word, and the others) for the new block that starts at row `top1`. */
function copyMerges(c: Ctx, x: Ins, top1: number): void {
  const { ws, sheet, ex, L } = c;
  const lx = ex[x.like];
  const L1 = colName(L + 1);
  for (const m of sheet.merges) {
    if (m.r1 < lx.top || m.r2 > lx.last || m.r2 <= m.r1) continue;
    const off = m.r1 - lx.top;
    const len = m.r2 - m.r1;
    if (m.c1 === L) {
      if (x.k > 1) ws.addMerge(L1 + top1 + ':' + colName(m.c2 + 1) + (top1 + x.k - 1));
      continue;
    }
    if (x.add.stack) {
      const per = perOf(c.det, x.add);
      if (off < perLikeOf(c.det.blocks[x.like], lx) && len < per)
        for (let gi = 0; gi < x.add.nums; gi++)
          ws.addMerge(colName(m.c1 + 1) + (top1 + gi * per + off) + ':' + colName(m.c2 + 1) + (top1 + gi * per + off + len));
      continue;
    }
    if (off + len < x.k && x.add.per > 1)
      ws.addMerge(colName(m.c1 + 1) + (top1 + off) + ':' + colName(m.c2 + 1) + (top1 + off + len));
  }
}

/** Rows of one number in the model block: the distance of its first two numbers, else all its rows. */
const perLikeOf = (like: SvcSheet['blocks'][number], lx: Ext): number =>
  like.groups.length > 1 ? like.rows[like.groups[1][0]].r - like.rows[like.groups[0][0]].r : lx.last - lx.top + 1;

/** A replaced block: every row takes the look of the same row of the number of the model block (1st row, 2nd row…). */
function cloneStack(c: Ctx, x: Ins, top1: number, shiftIf: (r0: number) => number): void {
  const lx = c.ex[x.like];
  const perLike = perLikeOf(c.det.blocks[x.like], lx);
  for (let j = 1; j < x.k; j++) {
    const src1 = shiftIf(Math.min(lx.top + (j % Math.max(1, perLike)), lx.last));
    cloneRow(c.ws, src1, top1 + j, rowMerges(c.ws, src1));
  }
}

/** A replaced block with 2+ rows per number: the cell of the number covers all its rows (as in forms with a 2nd person in an empty row), so they read back as posts. */
function mergeNumbers(c: Ctx, x: Ins, top1: number): void {
  const per = perOf(c.det, x.add);
  const numC = c.det.cols.num.c;
  if (numC == null || per < 2) return;
  const nc1 = numC + 1;
  for (let gi = 0; gi < x.add.nums; gi++) {
    const r = top1 + gi * per;
    if (!c.ws.merges().some((m) => m.c1 <= nc1 && m.c2 >= nc1 && m.r1 <= r && m.r2 >= r))
      c.ws.addMerge(colName(nc1) + r + ':' + colName(nc1) + (r + per - 1));
  }
}

/** A list of people in a state: the empty rows show only through the merged word, so the word covers all its rows. */
function coverStateRows(c: Ctx, top1: number, k: number): void {
  const { ws, L } = c;
  const L1 = colName(L + 1);
  if (ws.merges().some((m) => m.c1 === L + 1 && m.r1 === top1 && m.r2 >= top1 + k - 1)) return;
  const c2 = ws.merges().find((m) => m.r1 === top1 && m.r2 === top1 && m.c1 === L + 1)?.c2 ?? L + 1;
  for (const m of ws.merges().filter((y) => y.r1 >= top1 && y.r2 <= top1 + k - 1 && y.c1 <= c2 && y.c2 >= L + 1))
    ws.removeMerge(m);
  ws.addMerge(L1 + top1 + ':' + colName(c2) + (top1 + k - 1));
}

/** The values of a new block: the word, the numbers, the shifts and the hours. */
function writeAdded(c: Ctx, x: Ins, top1: number): void {
  const { ws, det, L } = c;
  ws.set(colName(L + 1) + top1, x.add.label);
  const numC = det.cols.num.c;
  const shC = det.cols.shift.c;
  const hrC = det.cols.hours.c;
  const per = perOf(det, x.add);
  for (let gi = 0; gi < (x.add.state ? 0 : x.add.nums); gi++) {
    const r = top1 + gi * per;
    if (numC != null) ws.set(colName(numC + 1) + r, gi + 1 + 'ο');
    if (shC != null && per > 1 && x.add.shifts !== false)
      for (let j = 0; j < per; j++) ws.set(colName(shC + 1) + (r + j), SHIFTS[j % SHIFTS.length]);
    const h = x.add.hours[gi];
    if (hrC != null && h) ws.set(colName(hrC + 1) + r, h, true);
  }
}

/** Puts one new block into the sheet, after the row `x.at`. */
function insertOne(c: Ctx, x: Ins): void {
  const { ws, wb, sheet, det, ex } = c;
  const after1 = x.at; // 1-based: the new rows go after it
  const lx = ex[x.like];
  const likeSecond = det.blocks[x.like].rows.length > 1 ? det.blocks[x.like].rows[1].r : lx.top;
  const shiftIf = (r0: number) =>
    curOf(c.done, r0) + 1 > after1 ? curOf(c.done, r0) + 1 + x.k : curOf(c.done, r0) + 1; // 1-based, after the insert
  const lf1 = shiftIf(lx.top);
  const firstMerges = rowMerges(ws, curOf(c.done, lx.top) + 1); // the merges of the model row, before the insert
  ws.insertRows(after1, x.k, curOf(c.done, likeSecond) + 1, wb);
  const top1 = after1 + 1;
  cloneRow(ws, lf1, top1, firstMerges);
  if (x.add.stack) cloneStack(c, x, top1, shiftIf);
  copyMerges(c, x, top1);
  if (x.add.state && x.k > 1) coverStateRows(c, top1, x.k);
  if (x.add.stack && !x.add.state) mergeNumbers(c, x, top1);
  writeAdded(c, x, top1);
  // formulas that count the list (COUNTA(F5:F30)): what goes in at the start or at the end belongs to their range
  if (x.at === ex[0].top && x.pos === -1) pullStarts(ws, sheet.name, after1 + 1 + x.k, after1 + 1);
  if (x.pos === det.blocks.length - 1 + 0.5)
    ws.growFormulas(sheet.name, curOf(c.done, ex[0].top) + 1, after1, after1 + x.k);
  c.done.push({ at: after1, k: x.k });
}

type Item = { src: 'old'; i: number; pos: number; order: number } | { src: 'add'; x: Ins; pos: number; order: number };
/** The order of the blocks in the new file: the ones that stayed and the new ones, by place. */
const orderOf = (det: SvcSheet, goneBlocks: Set<number>, ins: Ins[]): Item[] =>
  [
    ...det.blocks
      .map((_, i) => i)
      .filter((i) => !goneBlocks.has(i))
      .map((i): Item => ({ src: 'old', i, pos: i, order: 0 })),
    ...ins.map((x): Item => ({ src: 'add', x, pos: x.pos, order: x.order + 1 })),
  ].sort((a, b) => a.pos - b.pos || a.order - b.order);

/** The sheet of the copy read again after a change: its model and its blocks (null when it does not read as before). */
async function reread(data: Buffer, name: string, redetect: (sh: SheetModel) => SvcSheet | null) {
  const sheets = await modelOfBuffer(data);
  const sh = sheets.find((x) => x.name === name);
  return { sheets, sh, det: sh ? redetect(sh) : null };
}

/**
 * Between two blocks that were not neighbours before (or are new) exactly as much space stays as the form had (one row or none).
 * @returns the rows deleted and added (1-based), or a failure
 */
async function tidyGaps(data: Buffer, sh: SheetModel, det2: SvcSheet, seq: Item[], anyGap: boolean) {
  const touched = seq.slice(1).map((it, j) => {
    const pv = seq[j];
    return it.src === 'add' || pv.src === 'add' || it.i !== pv.i + 1;
  });
  const del2: number[] = [];
  const ins2: number[] = [];
  if (!touched.some(Boolean)) return { data, del2, ins2, ok: true as const };
  const ex2 = extents(det2, new Grid(sh));
  const want = anyGap ? 1 : 0;
  const gapN = ex2.slice(1).map((e, j) => e.top - ex2[j].last - 1);
  const j0 = gapN.findIndex((x) => x >= 1);
  let src1 = j0 >= 0 ? ex2[j0].last + 2 : -1;
  const wb2 = await Workbook.open(data);
  wb2.widen = false;
  const w2 = await wb2.sheet(sh.name);
  const sm: M[] = src1 > 0 ? rowMerges(w2, src1) : [];
  const jobs = touched
    .map((t, j) => ({ t, j }))
    .filter((x) => x.t && gapN[x.j] !== want)
    .sort((a, b) => b.j - a.j);
  for (const { j } of jobs) {
    if (gapN[j] > want) {
      for (let r1 = ex2[j + 1].top; r1 >= ex2[j].last + 2 + want; r1--) {
        if (rowHasFormula(w2, r1)) continue;
        if (!w2.deleteRow(r1, wb2, true)) return { data, del2, ins2, ok: false as const };
        del2.push(r1);
      }
    } else if (src1 > 0) {
      const at = ex2[j].last + 1;
      w2.insertRows(at, 1, src1, wb2);
      cloneRow(w2, src1 > at ? src1 + 1 : src1, at + 1, sm);
      ins2.push(at);
      if (src1 > at) src1++;
    }
  }
  return { data: del2.length || ins2.length ? await wb2.save() : data, del2, ins2, ok: true as const };
}

/** Where the old rows went: the new row of a row of the first file (null: deleted). */
function rowMapper(gone: Set<number>, ins: Ins[], del2: number[], ins2: number[]) {
  const gl = [...gone].sort((a, b) => a - b);
  const first = (r: number): number | null => {
    if (gone.has(r)) return null;
    return r + ins.reduce((s, x) => s + (x.at < r + 1 ? x.k : 0), 0) - gl.filter((x) => x < r).length;
  };
  return (r: number): number | null => {
    const a = first(r);
    if (a == null || del2.includes(a + 1)) return null;
    return a - del2.filter((d) => d < a + 1).length + ins2.filter((x) => x < a + 1).length;
  };
}

/**
 * Takes the blocks of `o.remove` out of the form and puts the duties of `o.add` in, in a copy of `tpl`.
 * @param tpl      the unit's file (it is not changed)
 * @param redetect reads the blocks of a sheet again (`detectSvc` with the same columns)
 * @returns the new file with its model and the translation of keys and rows, or `ok: false` with the reasons (nothing changed)
 */
export async function restructureSvc(
  tpl: Buffer,
  sheet: SheetModel,
  det: SvcSheet,
  o: RestructureIn,
  redetect: (sh: SheetModel) => SvcSheet | null,
): Promise<Restructured | RestructureFail> {
  const warnings: string[] = [];
  const fail = (w: string): RestructureFail => ({ ok: false, warnings: [...warnings, w] });
  const n = det.blocks.length;
  const ex = extents(det, new Grid(sheet));
  const L = det.cols.label.c;
  if (L == null || !n) return fail('Δεν αλλάζει η δομή του εντύπου: δεν βρέθηκε η στήλη με τις λέξεις των θέσεων.');
  const idx = new Map(det.blocks.map((b, i) => [svcKeyOf(b), i] as const));
  const removeIdx = [...new Set(o.remove.map((k) => idx.get(k)).filter((i): i is number => i != null))];
  // separator rows: they exist when some block has an empty row under it (rows go in and out without them and are tidied after)
  const anyGap = det.blocks.some((_, i) => i + 1 < n && ex[i].bottom > ex[i].last);
  const ins = placeAdds(det, ex, o, warnings);
  for (const x of ins)
    if (x.add.nums < 1 || !x.add.label.trim())
      return fail('Η υπηρεσία «' + x.add.label + '» δεν έχει νούμερα: δεν μπορεί να μπει στο έντυπο.');

  const wb = await Workbook.open(tpl);
  wb.widen = false;
  const ws = await wb.sheet(sheet.name);
  const { gone, goneBlocks } = markRemovals(ws, det, ex, removeIdx, warnings);
  // the insertions from the bottom to the top (the same place: the last of the list first, so they end in the order of the list)
  const c: Ctx = { ws, wb, sheet, det, ex, L, done: [] };
  for (const x of [...ins].sort((a, b) => b.at - a.at || b.order - a.order)) insertOne(c, x);
  // the removals (after the insertions), from the bottom to the top; when the first block goes, the ranges that started at it start at the next
  if (goneBlocks.has(0) && n > 1)
    pullStarts(ws, sheet.name, curOf(c.done, ex[0].top) + 1, curOf(c.done, ex[0].last) + 2);
  for (const r1 of [...gone].map((r0) => curOf(c.done, r0) + 1).sort((a, b) => b - a))
    if (!ws.deleteRow(r1, wb, true)) return fail(TABLES);
  const data1 = await wb.save();
  const r1st = await reread(data1, sheet.name, redetect);
  const seq = orderOf(det, goneBlocks, ins);
  if (!r1st.sh || !r1st.det || r1st.det.blocks.length !== seq.length) return fail(UNREAD);
  const tidy = await tidyGaps(data1, r1st.sh, r1st.det, seq, anyGap);
  if (!tidy.ok) return fail(TABLES);
  const fin = tidy.del2.length || tidy.ins2.length ? await reread(tidy.data, sheet.name, redetect) : r1st;
  if (!fin.sh || !fin.det || fin.det.blocks.length !== seq.length) return fail(UNREAD);
  const keys: Record<string, string> = {};
  const added: Record<string, string> = {};
  for (const [j, it] of seq.entries()) {
    const nb = fin.det.blocks[j];
    if (it.src === 'old') {
      keys[svcKeyOf(det.blocks[it.i])] = svcKeyOf(nb);
      continue;
    }
    if (nk(nb.label) !== nk(it.x.add.label))
      return fail(
        'Η νέα υπηρεσία «' + it.x.add.label + '» δεν αναγνωρίστηκε στη θέση της: η δομή του εντύπου δεν αλλάζει.',
      );
    added[it.x.add.value] = svcKeyOf(nb);
  }
  return {
    ok: true,
    data: tidy.data,
    sheets: fin.sheets,
    sheet: fin.sh,
    det: fin.det,
    keys,
    added,
    rowMap: rowMapper(gone, ins, tidy.del2, tidy.ins2),
    warnings,
  };
}
