// Η πίσω σελίδα της ΗΚΑΙ με χάρτη προτύπου (βήμα 5γ, shared/cellMapBack.ts): τι γράφει κάθε κελί `back` του χάρτη τη μέρα d.
// Το fillWithMap (cellFill.ts) παίρνει από εδώ τις εγγραφές και τις περνά από το safeWrite μαζί με τα άλλα κελιά του χάρτη: κελί με τύπο ή μέσα σε ένωση δεν γράφεται.
//   ενότητα με ΕΝΑ κελί: όλες οι γραμμές της μέρας στο κελί (μετά το safeWrite το finish τις γράφει με αναδίπλωση και ύψος γραμμής, όπως το έντυπο της εφαρμογής)
//   ενότητα με ΠΟΛΛΑ κελιά: κάθε μεταβολή διπλώνεται στο πλάτος του πρώτου κελιού (με την ένωσή του) και πιάνει όσα κελιά θέλει· μεταβολή που δεν χωρά ολόκληρη
//     δεν γράφεται και η εξαγωγή το λέει
//   μονό στοιχείο: ό,τι γράφει εκεί το έντυπο της εφαρμογής (αξιωματικοί υπηρεσίας, Λ/Υ, Δ/Υ, φρουρές, οχήματα, ατυχήματα)
// Οι γραμμές των ενοτήτων είναι οι ίδιες με το έντυπο άλλης μονάδας χωρίς χάρτη (backFill.ts backEntries), αριθμημένες «1.» «2.» ανά ενότητα.
// Στοιχείο της μέρας χωρίς κελί: η εξαγωγή το λέει (εκτός αν ο χρήστης είπε «δεν μπαίνει»). Χάρτης χωρίς κανένα κελί της πίσω σελίδας: μία γραμμή, μόνο όταν η μέρα έχει μεταβολές.
import { Workbook, colNum, type Sheet, type XlValue } from './xlsx';
import { mapHkBack, type HkBack } from './tplmap';
import { textPx } from './textfit';
import type { PlannedWrite } from './safeWrite';
import { backEntries } from './backFill';
import type { AppState, Person } from '../shared/domain';
import { fullName, hkOn } from '../shared/domain';
import type { ISODate } from '../shared/dates';
import type { CellMap, MapSlot } from '../shared/cellMap';
import { Grid, cellRef, type SheetModel } from '../shared/sheetModel';
import { buildLexicon } from '../shared/lexicon';
import { BACK_LABEL, BACK_ONES, BACK_SECS, BACK_SHORT, BACK_SKIP, backKey, backSkipped, isBackSec, isBackSlot, type BackItem, type BackOne, type BackSec, type BackSlot } from '../shared/cellMapBack';
import { DEFAULT_FORMAT, locateBack, numLabel, wrapText } from '../shared/backForm';
import { hkOrgans } from '../shared/hkaiText';
import { hkOffText } from '../shared/cadre';
import { hkaiVeh } from '../shared/vehicles';
import { postBy, seatMap } from '../shared/rules';
import { rankTxt } from '../shared/ranks';

const FONT = { name: 'Calibri', sz: 11, b: false }; const MDW = 7;
const rc = (ref: string) => { const m = /^([A-Z]+)(\d+)$/.exec(ref)!; return { r: Number(m[2]), c: colNum(m[1]) }; };

// οι γραμμές κάθε ενότητας τη μέρα d, όπως γράφονται (με τον αριθμό τους)
export function backLines(s: AppState, d: ISODate): Record<BackSec, string[]> {
  const out = Object.fromEntries(BACK_SECS.map(k => [k, [] as string[]])) as Record<BackSec, string[]>; const n: Partial<Record<BackSec, number>> = {};
  for (const e of backEntries(s, d, DEFAULT_FORMAT)) {
    if (!isBackSec(e.sec)) continue;
    out[e.sec].push((e.numbered ? numLabel((n[e.sec] = (n[e.sec] || 0) + 1), DEFAULT_FORMAT) + ' ' : '') + e.text);
  }
  return out;
}
// τα μονά στοιχεία τη μέρα d (null = η μέρα δεν έχει κάτι, ή η μονάδα δεν το χρησιμοποιεί)
export function backOnes(s: AppState, d: ISODate): Record<BackOne, string | number | null> {
  const pm = seatMap(s); const og = hkOrgans(s, d); const ly = og.ly != null ? pm.get(og.ly) : undefined, dy = og.dy != null ? pm.get(og.dy) : undefined;
  const who = (p: Person) => [rankTxt(p), p.spec ? '(' + p.spec + ')' : '', fullName(p)].filter(Boolean).join(' ');
  const g = s.guards[d] || {}; let night = 0, day24 = 0;
  for (const k in g) { const p = postBy(s, k); if (!p) continue; if (p.kind === 'th' || p.kind === 'sk' || p.kind === 'op') night++; else day24++; }
  const grd = hkOn(s.settings, 'grd'); const v = hkOn(s.settings, 'veh') ? hkaiVeh(s, d) : undefined;
  const tx = hkOn(s.settings, 'acc') ? s.hkaiManual?.[d]?.text || {} : {}; const acc = (k: 'accT' | 'accP' | 'accM') => tx[k]?.trim() || null;
  return {
    off: hkOffText(s, d) || null, ly: ly ? 'Λ/Υ: ' + who(ly) : null, lyN: ly ? who(ly) : null, dy: dy ? 'Δ/Υ: ' + who(dy) : null, dyN: dy ? who(dy) : null,
    night: grd && night ? night : null, day24: grd && day24 ? day24 : null,
    vType: v?.type || null, vProv: v?.prov ?? null, vKin: v?.kin ?? null, vMaint: v?.maint ?? null, vDmg: v?.dmg ?? null,
    accT: acc('accT'), accP: acc('accP'), accM: acc('accM'),
  };
}

export interface BackFill { plan: PlannedWrite[]; warnings: string[]; finish(written: { sheet: string; ref: string }[]): Promise<void> }
export async function backWrites(wb: Workbook, s: AppState, d: ISODate, m: CellMap): Promise<BackFill> {
  const slots = m.slots.filter(isBackSlot); const warnings: string[] = []; const plan: PlannedWrite[] = []; const rich: { sheet: string; ref: string; lines: string[] }[] = [];
  if (!slots.length && m.kind !== 'hkai') return { plan, warnings, finish: async () => {} };
  const lines = backLines(s, d); const ones = backOnes(s, d);
  const sheetOf = (x: BackSlot) => x.sheet || m.sheet; const sheets = new Map<string, Sheet>();
  const ws = async (name: string) => { let w = sheets.get(name); if (!w) { w = await wb.sheet(name); sheets.set(name, w); } return w; };
  const put = (x: BackSlot, value: string | number | null) => { const a = rc(x.ref); plan.push({ sheet: sheetOf(x), r: a.r - 1, c: a.c - 1, value }); };
  const by = new Map<BackItem, BackSlot[]>(); for (const x of slots) by.set(x.item, [...(by.get(x.item) || []), x]);
  for (const [item, cells0] of by) {
    if (!isBackSec(item)) { for (const x of cells0) put(x, ones[item]); continue; }
    const cells = [...cells0].sort((a, b) => a.i - b.i); const ls = lines[item];
    if (cells.length === 1) { put(cells[0], ls.join('\n') || null); if (ls.length) rich.push({ sheet: sheetOf(cells[0]), ref: cells[0].ref, lines: ls }); continue; }
    // πολλά κελιά: το πλάτος του πρώτου (με την ένωσή του) ορίζει πού διπλώνει μια γραμμή
    let max = 0;
    try { const w = await ws(sheetOf(cells[0])); const a = rc(cells[0].ref); const mg = w.mergeAt(cells[0].ref) || { c1: a.c, c2: a.c }; let px = 0; for (let c = mg.c1; c <= mg.c2; c++) px += Math.floor(w.colWidth(c) * MDW); max = Math.max(40, px - 8); } catch { max = 0; }   // το φύλλο λείπει: το λέει το safeWrite
    let at = 0; let full = false; let lost = 0;
    for (const t of ls) {
      const w = max ? wrapText(t, x => textPx(x, FONT), max) : [t];
      if (!full && at + w.length <= cells.length) { w.forEach((x, i) => put(cells[at + i], x)); at += w.length; } else { full = true; lost++; }
    }
    for (let i = at; i < cells.length; i++) put(cells[i], null);
    if (lost) warnings.push('Στην ενότητα «' + BACK_LABEL[item] + '» της πίσω σελίδας ' + (lost === 1 ? 'δεν χωρά 1 μεταβολή: δεν γράφτηκε' : 'δεν χωράνε ' + lost + ' μεταβολές: δεν γράφτηκαν') + ' (το έντυπο έχει ' + cells.length + ' γραμμές για αυτήν)');
  }
  // ---- στοιχεία της μέρας χωρίς κελί
  if (m.kind === 'hkai') {
    const have = new Set<BackItem>(slots.map(x => backKey(x.item))); const no = backSkipped(m.skip);
    const total = BACK_SECS.reduce((a, k) => a + lines[k].length, 0);
    if (!slots.length && !(m.skip || []).some(k => k.startsWith(BACK_SKIP))) {
      if (total) warnings.push('Ο χάρτης δεν έχει κελιά για την πίσω σελίδα (εγγραφές, διαγραφές, άδειες, ποινές, αιτήσεις, λοιπά): ' + (total === 1 ? '1 μεταβολή της μέρας δεν γράφτηκε' : total + ' μεταβολές της μέρας δεν γράφτηκαν') + '. Για να γράφονται, πες τα κελιά τους στο «Χάρτης…» (Ρυθμίσεις › Αρχεία Excel).');
    } else {
      for (const k of BACK_SECS) if (lines[k].length && !have.has(k) && !no.has(k)) warnings.push('Ο χάρτης δεν έχει κελί για «' + BACK_LABEL[k] + '» της πίσω σελίδας: ' + (lines[k].length === 1 ? '1 μεταβολή δεν γράφτηκε' : lines[k].length + ' μεταβολές δεν γράφτηκαν'));
      const lostOnes = BACK_ONES.filter(k => backKey(k) === k && ones[k] != null && ones[k] !== '' && !have.has(k) && !no.has(k));
      if (lostOnes.length) warnings.push('Ο χάρτης δεν έχει κελί για: ' + lostOnes.map(k => BACK_SHORT[k]).join(', ') + ' (πίσω σελίδα). ' + (lostOnes.length === 1 ? 'Δεν γράφτηκε.' : 'Δεν γράφτηκαν.'));
    }
  }
  // ενότητα σε ένα κελί: μετά το safeWrite, οι γραμμές γράφονται ξανά με αναδίπλωση και ύψος γραμμής (μόνο αν το κελί γράφτηκε)
  const finish = async (written: { sheet: string; ref: string }[]) => {
    for (const x of rich) if (written.some(w => w.sheet === x.sheet && w.ref === x.ref)) await wb.setRich(await ws(x.sheet), x.ref, x.lines.map(t => [{ t }]));
  };
  return { plan, warnings, finish };
}

// ---- οι ΠΡΟΤΑΣΕΙΣ της οθόνης «Χάρτης…» για ένα φύλλο: ό,τι διαβάζει η εφαρμογή από τις λέξεις του (κίτρινα κελιά που ο χρήστης δέχεται ή αλλάζει).
// Ενότητες (μόνο σε φύλλο με τρεις και πάνω): locateBack (shared/backForm.ts): ένα κελί δεξιά από την ετικέτα, ή οι γραμμές κάτω από αυτήν (ως 40, και μόνο όσες έχουν μορφή κελιού όταν η πρώτη έχει).
// Μονά στοιχεία: mapHkBack (tplmap.ts). Προτείνεται μόνο άδειο κελί χωρίς τύπο, το πρώτο της ένωσής του. buf: το αρχείο όπως το δείχνει η οθόνη (μετά τις αλλαγές γραμμών).
const MAX_ROWS = 40;
const ONE_KEYS: [keyof HkBack, BackOne][] = [['off', 'off'], ['ly', 'ly'], ['dy', 'dy'], ['night', 'night'], ['day24', 'day24'], ['vType', 'vType'], ['vProv', 'vProv'], ['vKin', 'vKin'], ['vMaint', 'vMaint'], ['vDmg', 'vDmg'], ['accT', 'accT'], ['accP', 'accP'], ['accM', 'accM']];
export async function proposeBack(buf: Buffer, sh: SheetModel, s: AppState): Promise<MapSlot[]> {
  const out: MapSlot[] = []; const seen = new Set<string>(); const g = new Grid(sh);
  const free = (r: number, c: number) => { const m = g.mergeOf(r, c); return !(m && (m.r1 !== r || m.c1 !== c)) && !g.isFormula(r, c) && g.text(r, c) === ''; };
  const add = (r: number, c: number, item: BackItem, i: number) => { const ref = cellRef(r, c); if (seen.has(ref) || !free(r, c)) return; seen.add(ref); out.push({ ref, t: 'back', item, i }); };
  const form = locateBack(sh, { lex: buildLexicon({ lists: s.settings.lists }) });
  // ενότητες μόνο όταν το φύλλο έχει τρεις διαφορετικές και πάνω: δύο λέξεις («ΕΓΓΡΑΦΕΣ», «ΔΙΑΓΡΑΦΕΣ») είναι συχνά στήλες αριθμών της μπροστινής σελίδας
  if (form && new Set(form.sections.filter(x => x.state === 'sure' && isBackSec(x.id)).map(x => x.id)).size >= 3) {
    let ws: Sheet | null = null; try { ws = await (await Workbook.open(buf)).sheet(sh.name); } catch { ws = null; }
    const styled = (r: number, c: number) => { const x = ws?.styleOf(cellRef(r, c)); return x != null && x !== 0; };
    for (const sec of form.sections) {
      const id = sec.id; if (sec.state !== 'sure' || !isBackSec(id) || out.some(x => x.t === 'back' && x.item === id)) continue;   // η πρώτη ενότητα κάθε είδους
      let slots = sec.slots.slice(0, MAX_ROWS);
      if (sec.layout === 'below' && slots.length && styled(slots[0].r, slots[0].c)) { const i = slots.findIndex(x => !styled(x.r, x.c)); if (i > 0) slots = slots.slice(0, i); }
      slots.forEach((sl, i) => add(sl.r, sl.c, id, i));
    }
  }
  const B = mapHkBack(sh.rows as XlValue[][], sh.merges.map(m => ({ r1: m.r1 + 1, c1: m.c1 + 1, r2: m.r2 + 1, c2: m.c2 + 1 })), s.settings.place || '');
  for (const [k, item] of ONE_KEYS) { const ref = B[k]; if (ref) { const a = rc(ref); add(a.r - 1, a.c - 1, item, 0); } }
  return out;
}
