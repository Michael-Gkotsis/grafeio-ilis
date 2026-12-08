// biome-ignore-all format: dense table-style code, kept line for line as in main (reformatted it breaks the size limits of rule 6; a later PR splits it)
// The people in rooms of ANOTHER unit, with VLOOKUP formulas into a data list (unit templates, phase 3b): the key cells the formulas
// of the unit read. ONLY the keys are written, never a formula.
// Purpose: `detectRooms` (finds the sheets and the key column), `planRooms` (the keys to write, and a check with the formula
//   evaluator that the unit's formulas find the person in the data list).
// Does NOT: read or write any file (src/main/tplLists.ts and `safeWrite` do) or change a formula.
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (src/shared/unitLists.ts, #371).
// Covering test: test/unit-lists.test.ts.
import { key as cellKey, type SheetModel } from './sheetModel';
import { fullName, type Person } from '../model/person';
import type { AppState } from '../model/state';
import { activePeople } from '../duty/indexes';
import { Evaluator, UNSUPPORTED, type Val } from './sheetEval';
import { nk, oursKey, txt, type Write } from './listCommon';

// ------------------------------------------------------------------ PEOPLE IN ROOMS: the key cells the VLOOKUP formulas of the unit read
export interface RoomSheet { sheet: string; keyCol: number; rows: number[]; table: { sheet: string; keyCol: number; first: number; last: number; headerRow: number | null; lastC: number | null; firstC: number | null; formulas: number }; lookups: number }
const VL = /VLOOKUP\(\s*\$?([A-Z]{1,3})\$?(\d+)\s*,\s*(?:'((?:[^']|'')+)'|([^'!,()]+))!\$?([A-Z]{1,3})\$?(\d+):\$?([A-Z]{1,3})\$?(\d+)\s*,\s*(\d+)\s*,\s*(0|FALSE)\s*\)/i;
const colNo = (s: string) => s.toUpperCase().split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
export function detectRooms(sheets: SheetModel[], o: { sheet?: string } = {}): RoomSheet[] {
  const out: RoomSheet[] = [];
  for (const sh of sheets) {
    if (o.sheet && sh.name !== o.sheet) continue;
    const byKey = new Map<string, { col: number; rows: Set<number>; table: string; k1: number; r1: number; r2: number; n: number }>();
    for (const [k, f] of sh.formulas) {
      const [r, c] = k.split(':').map(Number); const m = VL.exec(f); if (!m) continue;
      const tsheet = (m[3] ? m[3].replace(/''/g, "'") : m[4]).trim(); if (tsheet === sh.name || !sheets.some(x => x.name === tsheet)) continue;
      const kc = colNo(m[1]), kr = Number(m[2]) - 1; if (kr !== r || kc === c) continue;       // the key is in the same row
      const id = kc + '|' + tsheet + '|' + m[5] + m[6] + ':' + m[7] + m[8];
      const x = byKey.get(id) || { col: kc, rows: new Set<number>(), table: tsheet, k1: colNo(m[5]), r1: Number(m[6]) - 1, r2: Number(m[8]) - 1, n: 0 };
      x.rows.add(r); x.n++; byKey.set(id, x);
    }
    // key cells that are formulas (the unit pulls them from another sheet) are never written: only the empty ones and the texts count
    for (const x of byKey.values()) for (const r of [...x.rows]) if (sh.fx.has(cellKey(r, x.col))) x.rows.delete(r);
    const best = [...byKey.values()].sort((a, b) => b.rows.size - a.rows.size)[0];
    if (!best || best.rows.size < 3) continue;
    const t = sheets.find(x => x.name === best.table)!;
    // headers of the data table: ΕΠΩΝΥΜΟ and ΟΝΟΜΑ in a row above the area of the VLOOKUP
    let headerRow: number | null = null, lastC: number | null = null, firstC: number | null = null;
    for (let r = 0; r < Math.min(t.rows.length, best.r1 + 1, 40) && headerRow == null; r++) {
      const row = t.rows[r] || []; const li = row.findIndex(v => /^ΕΠΩΝΥΜΟ$/.test(nk(v))), fi = row.findIndex(v => /^ΟΝΟΜΑ$/.test(nk(v)));
      if (li >= 0 && fi >= 0) { headerRow = r; lastC = li; firstC = fi; }
    }
    out.push({ sheet: sh.name, keyCol: best.col, rows: [...best.rows].sort((a, b) => a - b), table: { sheet: best.table, keyCol: best.k1, first: best.r1, last: Math.min(best.r2, t.rows.length - 1), headerRow, lastC, firstC, formulas: best.n }, lookups: best.n });
  }
  return out;
}
export interface RoomPlan { writes: Write[]; keys: { pid: number; key: string; r: number }[]; unplaced: { who: string; why: string }[]; full: number; cross: { checked: number; matched: number; unevaluated: number; mismatches: string[] }; warnings: string[] }
/** `o.who`: '' = every active person with a room, else the name of the squadron / company. */
export function planRooms(sheets: SheetModel[], det: RoomSheet, s: AppState, o: { who?: string; ours?: Record<string, string> } = {}): RoomPlan {
  const sh = sheets.find(x => x.name === det.sheet)!; const t = sheets.find(x => x.name === det.table.sheet)!; const ours = o.ours || {};
  const plan: RoomPlan = { writes: [], keys: [], unplaced: [], full: 0, cross: { checked: 0, matched: 0, unevaluated: 0, mismatches: [] }, warnings: [] };
  const ev = new Evaluator(sheets);
  if (det.table.headerRow == null || det.table.lastC == null || det.table.firstC == null) { plan.warnings.push('Η λίστα δεδομένων «' + t.name + '» δεν έχει στήλες ΕΠΩΝΥΜΟ και ΟΝΟΜΑ: δεν βρέθηκε ποιος είναι ποιος, τίποτα δεν γράφτηκε.'); return plan; }
  const want = activePeople(s).filter(p => p.room != null && (!o.who || nk(p.sub || '') === nk(o.who)));
  want.sort((a, b) => (a.room ?? 0) - (b.room ?? 0) || a.last.localeCompare(b.last, 'el') || a.first.localeCompare(b.first, 'el'));
  // the row of each person in the data list: the same last + first name (no accents, any case) and only one row
  const rowsOfKey = new Map<string, number[]>();
  for (let r = det.table.first; r <= det.table.last; r++) {
    const l = nk(t.rows[r]?.[det.table.lastC]), f = nk(t.rows[r]?.[det.table.firstC]); if (!l || !f) continue;
    const k = l + '|' + f; rowsOfKey.set(k, [...(rowsOfKey.get(k) || []), r]);
  }
  const free = det.rows.filter(r => { const cur = txt(sh.rows[r]?.[det.keyCol]); return cur === '' || cur === ours[oursKey(sh.name, r, det.keyCol)]; });
  const existing = new Set(det.rows.map(r => nk(sh.rows[r]?.[det.keyCol])).filter(Boolean));
  const keyOf = (p: Person): string | null => {
    const hit = rowsOfKey.get(nk(p.last) + '|' + nk(p.first)); if (!hit) { plan.unplaced.push({ who: fullName(p), why: 'δεν υπάρχει στη λίστα δεδομένων' }); return null; }
    if (hit.length > 1) { plan.unplaced.push({ who: fullName(p), why: 'υπάρχει πάνω από μία φορά στη λίστα δεδομένων' }); return null; }
    const v = ev.cell(t, hit[0], det.table.keyCol);
    if (v === UNSUPPORTED || v == null || v === '' || typeof v === 'object') { plan.unplaced.push({ who: fullName(p), why: 'το κλειδί του στη λίστα δεδομένων δεν διαβάζεται' }); return null; }
    return String(v);
  };
  let i = 0;
  for (const p of want) {
    const k = keyOf(p); if (k == null) continue;
    if (existing.has(nk(k))) continue;               // already written in the sheet (by the office)
    if (i >= free.length) { plan.full++; plan.unplaced.push({ who: fullName(p), why: 'δεν υπάρχει ελεύθερη γραμμή στο φύλλο' }); continue; }
    const r = free[i++]; plan.writes.push({ sheet: sh.name, r, c: det.keyCol, value: k, exact: true }); plan.keys.push({ pid: p.id, key: k, r });
  }
  // check with the formula evaluator: with the keys in, the formulas of the row give the person's row in the data list (not #N/A)
  if (plan.keys.length) {
    const copy: SheetModel = { ...sh, rows: sh.rows.map(r => (r ? [...r] : [])), fx: sh.fx, formulas: sh.formulas };
    for (const w of plan.writes) { while (copy.rows.length <= w.r) copy.rows.push([]); copy.rows[w.r][w.c] = w.value as string; }
    const ev2 = new Evaluator(sheets.map(x => (x.name === sh.name ? copy : x)));
    for (const kx of plan.keys) for (const [fk, f] of sh.formulas) {
      const [r, c] = fk.split(':').map(Number); if (r !== kx.r || c === det.keyCol) continue;
      const m = VL.exec(f); if (!m) continue; plan.cross.checked++;
      const v = ev2.cell(copy, r, c) as Val | typeof UNSUPPORTED;
      if (v === UNSUPPORTED) plan.cross.unevaluated++; else if (typeof v === 'string' && v.startsWith('#')) plan.cross.mismatches.push(sh.name + '!' + String.fromCharCode(65 + c) + (r + 1)); else plan.cross.matched++;
    }
  }
  for (const u of plan.unplaced) plan.warnings.push(u.who + ': ' + u.why + ' (δεν μπήκε στο φύλλο «' + sh.name + '»)');
  return plan;
}
