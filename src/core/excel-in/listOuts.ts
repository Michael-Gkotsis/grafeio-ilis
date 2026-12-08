// biome-ignore-all format: dense table-style code, kept line for line as in main (reformatted it breaks the size limits of rule 6; a later PR splits it)
// The outs and the leaves of ANOTHER unit, two lists side by side (unit templates, phase 3b): the lists are found from the words of
// their titles and headers, each list has its own columns.
// Purpose: `detectOuts` (finds the lists), `outsRowsOf` (who is out / on leave on a day), `planOuts` (the writes).
// Does NOT: read or write any file (src/main/tplLists.ts and `safeWrite` do). A row with text of the unit in the cells to write stays as it is.
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (src/shared/unitLists.ts, #371).
// Covering test: test/unit-lists.test.ts.
import { Grid, key as cellKey, type SheetModel } from './sheetModel';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { activePeople } from '../duty/indexes';
import { dutyMin } from '../duty/statuses';
import { rankTxt } from '../people/ranks';
import { backBy } from '../statuses/hours';
import { dmy, type ISODate } from '../lib/dates';
import { NUM_LABEL, lexOf, mergeStart, nameOf, nk, oursKey, rankLike, txt, type NameFmt, type Write } from './listCommon';

// ------------------------------------------------------------------ OUTS / LEAVES side by side
export type OutsRole = 'aa' | 'sub' | 'rank' | 'name' | 'from' | 'to' | 'note';
export const OUTS_ROLES: OutsRole[] = ['aa', 'sub', 'rank', 'name', 'from', 'to', 'note'];
export const OUTS_ROLE_LABEL: Record<OutsRole, string> = { aa: 'Α/Α', sub: 'Ίλη', rank: 'Βαθμός', name: 'Ονοματεπώνυμο', from: 'Έναρξη', to: 'Επιστροφή', note: 'Παρατηρήσεις' };
export interface OutsList { side: 'o' | 'l'; title: string; titleRow: number; header: number; first: number; last: number; c1: number; c2: number; cols: Partial<Record<OutsRole, number>> }
export interface OutsSheet { sheet: string; lists: OutsList[]; titleRow: number | null; sig: number | null }
const OUT_HEAD: [OutsRole, RegExp][] = [['aa', /^(Α\/Α|ΑΑ|Α\.Α\.?)$/], ['sub', /^(ΙΛΗ|ΛΟΧΟΣ|ΤΜΗΜΑ)$/], ['rank', /^ΒΑΘΜ/], ['name', /^(ΟΝΟΜΑΤΕΠΩΝΥΜΟ|ΟΝΟΜ\/?ΜΟ)$/], ['from', /^(ΕΝΑΡΞΗ|ΑΠΟ|ΑΝΑΧΩΡΗΣΗ)$/], ['to', /^(ΕΠΙΣΤΡΟΦΗ|ΕΩΣ|ΜΕΧΡΙ|ΛΗΞΗ)$/], ['note', /^(ΠΑΡΑΤΗΡΗΣΕΙΣ|ΠΑΡ\/ΣΕΙΣ)$/]];
const OUT_TITLES: ['o' | 'l', RegExp][] = [['o', /^(ΕΞΟΔΟΥΧΟΙ|ΠΑΡΑΜΕΝΟΝΤΕΣ)$/], ['l', /^(ΑΔΕΙΟΥΧΟΙ|ΣΕ ΑΔΕΙΑ)$/]];
export function detectOuts(sh: SheetModel, o: { cols?: Record<string, number> } = {}): OutsSheet | null {
  const g = new Grid(sh); const titles: { side: 'o' | 'l'; title: string; r: number; c: number }[] = [];
  for (let r = 0; r < Math.min(sh.rows.length, 60); r++) for (const [c, v] of (sh.rows[r] || []).entries()) {
    const t = nk(v); const hit = OUT_TITLES.find(([, re]) => re.test(t)); if (hit && typeof v === 'string' && !g.isFormula(r, c)) titles.push({ side: hit[0], title: t, r, c });
  }
  if (!titles.length) return null;
  const sorted = [...titles].sort((a, b) => a.r - b.r || a.c - b.c); const lists: OutsList[] = [];
  const sigAt = (from: number): number | null => { for (let r = from; r < sh.rows.length; r++) if ((sh.rows[r] || []).some(v => /^(Ο|Η|ΤΟ|ΟΙ)$/.test(nk(v)))) return r; return null; };
  for (const t of sorted) {
    // the columns of the list: from the left edge of its title to the left edge of the next title on the same row (a title may be
    // merged over the columns of its list)
    const left = (x: { r: number; c: number }) => mergeStart(g, x.r, x.c);
    const next = sorted.filter(x => x.r === t.r && x.c > t.c).map(left)[0];
    const c1 = left(t); const c2 = next != null ? next - 1 : 60;
    for (let r = t.r + 1; r <= t.r + 4 && r < sh.rows.length; r++) {
      const cols: Partial<Record<OutsRole, number>> = {};
      for (const [c, v] of (sh.rows[r] || []).entries()) { if (c < c1 || c > c2) continue; const k = OUT_HEAD.find(([, re]) => re.test(nk(v)))?.[0]; if (k && cols[k] == null) cols[k] = mergeStart(g, r, c); }
      if (!(Object.keys(cols).length >= 2 && (cols.name != null || cols.rank != null))) continue;
      if (o.cols) for (const [k, c] of Object.entries(o.cols)) if (k.startsWith(t.side + '.')) cols[k.slice(2) as OutsRole] = c;
      const hEnd = Math.max(r, ...Object.values(cols).map(c => g.mergeOf(r, c as number)?.r2 ?? r));
      const first = hEnd + 1; const sig = sigAt(first) ?? sh.rows.length; const keyC = cols.aa;
      // ready rows: as long as the Α/Α column is numbered (a number, «1ο» or a formula), before the signatures or a new list
      let last = first;
      if (keyC == null) { last = first - 1; for (let rr = first; rr < sig && rr < first + 60 && !titles.some(x => x.r === rr); rr++) { if ((sh.rows[rr] || []).slice(c1, c2 + 1).some(v => txt(v) !== '')) break; last = rr; } if (last < first) last = first; }
      if (keyC != null) { last = first - 1; for (let rr = first; rr < sig && !titles.some(x => x.r === rr && x.c >= c1 && x.c <= c2); rr++) { const v = sh.rows[rr]?.[keyC]; if (typeof v === 'number' || NUM_LABEL.test(nk(v)) || sh.fx.has(cellKey(rr, keyC))) last = rr; else break; } if (last < first) last = first; }
      // Α/Α in the header but empty cells below (a blank template with borders): the same rule as for a list without Α/Α
      if (keyC != null && last <= first && !(typeof sh.rows[first]?.[keyC] === 'number' || NUM_LABEL.test(nk(sh.rows[first]?.[keyC])) || sh.fx.has(cellKey(first, keyC)))) {
        last = first - 1; for (let rr = first; rr < sig && rr < first + 60 && !titles.some(x => x.r === rr); rr++) { if ((sh.rows[rr] || []).slice(c1, c2 + 1).some(v => txt(v) !== '')) break; last = rr; } if (last < first) last = first;
      }
      lists.push({ side: t.side, title: t.title, titleRow: t.r, header: r, first, last, c1, c2: Math.min(c2, Math.max(0, ...Object.values(cols).map(Number)) + 3), cols });
      break;
    }
  }
  if (!lists.length) return null;
  let titleRow: number | null = null; for (let r = 0; r < Math.min(...lists.map(l => l.titleRow)); r++) if ((sh.rows[r] || []).some(v => /^ΚΑΤΑΣΤΑΣΗ ΕΞΟΔΟΥΧΩΝ/.test(nk(v)))) titleRow = r;
  return { sheet: sh.name, lists, titleRow, sig: sigAt(Math.max(...lists.map(l => l.last)) + 1) };
}
export interface OutsRow { p: Person; from: string; to: string; sub: string }
/** The outs of the day and the people on leave (a leave that covers the day), in the order of the Δυναμολόγιο. */
export function outsRowsOf(s: AppState, d: ISODate, outs: { p: Person }[]): { outs: OutsRow[]; leaves: OutsRow[] } {
  const leaves: OutsRow[] = []; const seen = new Set<number>(); const dm = dutyMin(s.settings);
  // a leave or an honorary leave that covers the day; not pending, and not someone who returns before the duties start (same rule as the states, stateWho)
  for (const p of activePeople(s)) {
    const st = s.statuses.find(x => x.pid === p.id && (x.type === 'LEAVE' || x.type === 'HON') && !x.pending && x.from <= d && (x.open || x.to >= d) && !backBy(x, d, dm));
    if (!st || seen.has(p.id)) continue; seen.add(p.id);
    leaves.push({ p, from: dmy(st.from), to: st.open ? '' : dmy(st.to), sub: p.sub || '' });
  }
  return { outs: outs.map(x => ({ p: x.p, from: '', to: '', sub: x.p.sub || '' })), leaves };
}
export interface OutsPlan { writes: Write[]; counts: { o: number; l: number }; unplaced: { side: 'o' | 'l'; who: string }[]; cleared: number; warnings: string[] }
export function planOuts(sh: SheetModel, det: OutsSheet, rows: { outs: OutsRow[]; leaves: OutsRow[] }, ours: Record<string, string> = {}, nameFmt?: NameFmt): OutsPlan {
  const plan: OutsPlan = { writes: [], counts: { o: 0, l: 0 }, unplaced: [], cleared: 0, warnings: [] }; const g = new Grid(sh);
  const stop = det.sig ?? Infinity;
  const mine = (r: number, c: number) => oursKey(sh.name, r, c);
  for (const L of det.lists) {
    const data = L.side === 'o' ? rows.outs : rows.leaves; const cols = L.cols;
    let i = 0; let rr = L.first;
    const cellAt = (r: number, c: number | undefined) => { if (c == null) return null; const m = g.mergeOf(r, c); const at = m ? { r: m.r1, c: m.c1 } : { r, c }; return { ...at, cur: txt(sh.rows[at.r]?.[at.c]), fx: sh.fx.has(cellKey(at.r, at.c)), child: !!m && (m.r1 !== r || m.c1 !== c) && at.c !== c } };
    const roleKeys = (['rank', 'name', 'sub', 'from', 'to', 'note'] as OutsRole[]).filter(k => cols[k] != null);
    for (; i < data.length && rr <= L.last && rr < stop; rr++) {
      const x = data[i];
      // a row with foreign text in the cells we would write: it stays as it is
      const busy = roleKeys.some(k => { const a = cellAt(rr, cols[k]); return !!a && (a.fx || (a.cur !== '' && a.cur !== ours[mine(a.r, a.c)] && !(k === 'rank' && rankLike(lexOf(), a.cur)))); });
      if (busy) continue;
      const v: Partial<Record<OutsRole, string>> = { rank: rankTxt(x.p), name: nameOf(x.p, nameFmt), sub: x.sub, from: x.from, to: x.to };
      for (const k of roleKeys) { if (v[k] === undefined) continue; const a = cellAt(rr, cols[k])!; plan.writes.push({ sheet: sh.name, r: a.r, c: a.c, value: v[k]!, ...(a.cur && a.cur !== ours[mine(a.r, a.c)] ? { over: a.cur } : {}) }); }
      if (cols.aa != null) { const a = cellAt(rr, cols.aa)!; if (!a.fx && a.cur === '' && sh.rows[a.r]?.[a.c] == null) plan.writes.push({ sheet: sh.name, r: a.r, c: a.c, value: i + 1 }); }
      i++; plan.counts[L.side]++;
    }
    for (; i < data.length; i++) { plan.unplaced.push({ side: L.side, who: nameOf(data[i].p, nameFmt) }); }
    // rows the app wrote before that are now too many: cleared
    for (let r = rr; r < Math.min(stop, L.last + 1); r++) for (const k of roleKeys) {
      const a = cellAt(r, cols[k]); if (a && !a.fx && a.cur && a.cur === ours[mine(a.r, a.c)]) { plan.writes.push({ sheet: sh.name, r: a.r, c: a.c, value: null }); plan.cleared++; }
    }
  }
  for (const u of plan.unplaced) plan.warnings.push((u.side === 'o' ? 'Εξοδούχος' : 'Αδειούχος') + ' ' + u.who + ' δεν χώρεσε στη λίστα του αρχείου: δεν γράφτηκε.');
  const sides = new Set(det.lists.map(l => l.side));
  if (!sides.has('o') && rows.outs.length) plan.warnings.push('Το αρχείο δεν έχει λίστα εξοδούχων: ' + rows.outs.length + ' δεν γράφτηκαν.');
  if (!sides.has('l') && rows.leaves.length) plan.warnings.push('Το αρχείο δεν έχει λίστα αδειούχων: ' + rows.leaves.length + ' δεν γράφτηκαν.');
  return plan;
}
