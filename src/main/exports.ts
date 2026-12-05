// Συμπλήρωση των εντύπων της Ίλης από την κατάσταση της εφαρμογής (06, 11).
// Κάθε συνάρτηση παίρνει το κενό template και επιστρέφει το συμπληρωμένο αρχείο.
import { addDays, dm, dmy, hkDate, parseD, weekday, DOW_GEN, MON_SHORT, type ISODate } from '../shared/dates';
import { dayTimes, retNote, retTxt } from '../shared/returns';
import { outNoteOf, withNote } from '../shared/weekend';
import { norm } from '../shared/text';
import { backBy } from '../shared/hours';
import { byName, hkOrgans, hkaiAdikLines, hkaiDiaLines, hkaiEgrLines, hkaiLeaveLines, hkaiPunLines, hkaiReqLines } from '../shared/hkaiText';
import { TYPES, DEFAULT_BLOCKS, DEFAULT_BLOCKS_SPEN, DEFAULT_DUTY_START, isOutsAll, blocksOf, coversDay, dutyStartOf, hkOn, fatherTxt, fullName, groupKey, hasShift, phaseBase, phaseName, PHASE_NAME, type AppState, type BlockDef, type Person, type Phase, type Post, type Status } from '../shared/domain';
import { live, absKeysOf, hkColsOf, hkRowsOf, isAway, itemKey, kolKeysOf, rankTxt, statusLbl, type HkColDef, type HkRows } from '../shared/ranks';
import { fileNameOf, frouraName } from '../shared/fileNames';
import { formText, hkRowLabel, reportOf, unitKindOf, unitText } from '../shared/unit';
import { seatMap, dutyMin, hkaiCounts, outMinOn, postBy, postsOf, stateOn, statusesFrom } from '../shared/rules';
import { DAY_GROUPS, dayBook, whenList, type DayGroup, type DayRow } from '../shared/outsDay';
import { Workbook, colName, colNum, sheetSafe, splitRef, toSerial, unesc, type Sheet, type XlValue } from './xlsx';
import { HK_COLS, cleanHkaiCells, detectHkai, type HkaiMap } from '../shared/sources';
import { hkOffText } from '../shared/cadre';
import { foreignBack, hkaiAdaptive } from './tplAdapt';
import { listsFill } from './tplLists';
import { fillByMap } from './cellFill';
import type { CellMap } from '../shared/cellMap';
import { byRoom, outsAndStay, outsNote, stayNote } from '../shared/outsStay';
import { withAutoOuts } from '../shared/autoOut';
import { FROURA_FORMS, absenceOf, dutyName, frouraLayout, frouraTables, lyLine, tableRowSpan, type FrouraTable, type TableCols } from '../shared/froura';
import { mapFroura, mapHkBack, mapOuts, textCells, tnorm, type FList, type FNum, type FrouraMap, type FTable, type TCell } from './tplmap';
import { outsSig2Of, sigsCustom, sigsFor, sigsPage2, sigsSaved, type Sig, type SigForm } from '../shared/sigs';
import { SIG_TAG, placeSigs } from './sigs';
import { formPart, xlLook, type XlPart } from '../shared/xlLook';
import { headFor } from '../shared/docHead';
import { applyHead, headBlocks, type HeadDone } from './headWrite';
import { applyMoves, blockOf, swapHeadDate } from './layout';
import type { Block, LayoutForm, LayoutSheet, Moves } from '../shared/layout';
import { statNoOut } from '../shared/stat';
import { hkaiVeh } from '../shared/vehicles';
import { isDecision } from '../shared/backForm';
export { FROURA_FORMS };

export const who = (p: Person) => [rankTxt(p), p.spec ? '(' + p.spec + ')' : '', fullName(p)].filter(Boolean).join(' ');
const titleDate = (d: ISODate, longYear: boolean) => { const x = parseD(d); return String(x.getDate()).padStart(2, '0') + ' ' + MON_SHORT[x.getMonth()] + ' ' + (longYear ? x.getFullYear() : String(x.getFullYear()).slice(2)); };
export { byRoom };

export interface ExportResult { name: string; data: Buffer; warnings: string[]; layout?: LayoutSheet[]; sheet?: string; sheets?: string[]; empty?: string[] }   // empty: τα κελιά (όπως βγήκαν) των κενών θέσεων της ΦΡΟΥΡΑΣ, μόνο για την προεπισκόπηση στην οθόνη (δεν γράφεται στο αρχείο)· sheet: το φύλλο του εντύπου (ΠΣΚ: αυτό κρατιέται)· sheets: τα δύο φύλλα της «Όλης της δύναμης» (εξοδούχοι, δύναμη)

// Λόχος/Τάγμα (Michael, 18/10): οι λέξεις της ίλης στα κείμενα του template («ΔΚΤΗΣ ΙΛΗΣ», «2Η ΕΠΧΙΑ») γίνονται του λόχου,
// πριν γραφτεί οτιδήποτε (ό,τι γράφει η εφαρμογή, π.χ. η κεφαλίδα, έχει ήδη τις σωστές). Και ανάποδα (20/10): δικό σου
// template του λόχου σε ίλη παίρνει τις λέξεις της ίλης. Τα templates της εφαρμογής είναι της ίλης και εκεί δεν αλλάζουν.
export async function unitWords(wb: Workbook, s: AppState) {
  const kind = unitKindOf(s.settings);
  await wb.mapTexts(t => unitText(t, kind));
}
// Οι υπογραφές ενός εντύπου (Michael, 20/10): όσες έδωσες τη στιγμή που βγαίνει (over), αλλιώς οι δικές σου των Ρυθμίσεων·
// χωρίς αυτές μένουν του εντύπου. def: για το κελί {ΥΠΟΓΡΑΦΕΣ} σε δικό σου template, όταν δεν άλλαξες τίποτα.
export function sigsOf(s: AppState, form: SigForm, over?: Sig[] | null): { sigs: Sig[] | null; def: Sig[] } {
  const def = sigsFor(s.settings, sigsSaved(s.settings, form));
  return { sigs: over ? sigsFor(s.settings, over) : sigsCustom(s.settings, form) ? def : null, def };
}
// Υπογραφές σε κάθε φύλλο, και μετά ό,τι μετακίνησες πάνω στο χαρτί (κεφαλίδα, ημερομηνία, υπογραφές: layout.ts).
// more: τα άλλα κομμάτια του φύλλου (κεφαλίδα, τόπος και ημερομηνία)· key: ποιο φύλλο του εντύπου (LAYOUT_SHEETS)
// tagOnly: οι υπογραφές μόνο στο {ΥΠΟΓΡΑΦΕΣ} (Excel της εφαρμογής, χωρίς υπογραφές δικές τους)· after, names: Έντυπα (placeSigs)
// sigs: δικές του υπογραφές αυτού του φύλλου (σελίδα 2 των Εξοδούχων «Όλη η δύναμη»), αλλιώς οι υπογραφές του εντύπου
export interface SheetPart { ws: Sheet; key: string; more: (Block | null)[]; tagOnly?: boolean; after?: number; names?: string[]; sigs?: { sigs: Sig[] | null; def: Sig[] }; designed?: boolean }   // designed: επικεφαλίδα που σχεδίασες (γράμματα και θέσεις δικές της: ούτε restyle ούτε αλλαγή κεφαλίδας/ημερομηνίας)
export async function signSheets(wb: Workbook, sheets: SheetPart[], s: AppState, form: SigForm, over: Sig[] | null | undefined, warnings: string[], moves?: (key: string) => Moves | undefined): Promise<LayoutSheet[]> {
  const g = sigsOf(s, form, over); const out: LayoutSheet[] = [];
  const mv = moves || ((key: string) => (form === 'reports' ? undefined : s.settings.layout?.[form as LayoutForm]?.[key]));
  const L = xlLook(s.settings); const hdr = formPart(L, 'hdr'), sig = formPart(L, 'sig');
  for (const x of sheets) {
    const mine = x.sigs ?? g;
    const sg = await placeSigs(wb, x.ws, mine.sigs, mine.def, warnings, { tagOnly: x.tagOnly, after: x.after, names: x.names });
    const blocks = [...x.more.filter((b): b is Block => !!b), ...sg];
    // γράμματα της κεφαλίδας και των υπογραφών (Ρυθμίσεις › Γράμματα Excel), πριν μετακινηθούν
    for (const b of blocks) { if (x.designed && b.id === 'head') continue; const o = b.id === 'head' ? hdr : /^s\d/.test(b.id) ? sig : null; if (o) await restyle(wb, x.ws, b, o); }
    // ημερομηνία αριστερά και κεφαλίδα δεξιά (εκτός αν hdLeft)· οι θέσεις που έσυρες μετρούν ΜΕΤΑ, από τη νέα θέση
    // (Michael, 29/10 22:04: η ΗΚΑΙ μένει με την κεφαλίδα αριστερά)
    const sw = s.settings.hdLeft || form === 'hkai' || x.designed ? blocks : await swapHeadDate(wb, x.ws, blocks);
    out.push({ key: x.key, sheet: x.ws.name, blocks: applyMoves(wb, x.ws, sw, mv(x.key)) });
  }
  return out;
}

// Τα Excel που φτιάχνει η εφαρμογή (excel.ts: Έλεγχος υπηρεσιών, Δυναμολόγιο, Στελέχη, Οπλισμός) όπως όλα τα έντυπα
// (Michael, 22/10): οι υπογραφές της λίστας τους μία κενή γραμμή κάτω από κάθε φύλλο, σε όλο το πλάτος του, και μετά ό,τι
// μετακίνησες (κεφαλίδα, ημερομηνία, τίτλος, υπογραφές). Χωρίς υπογραφές και μετακινήσεις το φύλλο μένει όπως ήταν.
export interface MadeMark { sheet: string; key: string; head: string[]; date: string[]; title: string[]; foot: number; cols: number }
// headId: επικεφαλίδα μόνο για αυτή τη φορά (αλλιώς η αρχική του εγγράφου, Ρυθμίσεις › Επικεφαλίδες εγγράφων)· date: η ημερομηνία του εγγράφου
// για το στοιχείο «τόπος και ημερομηνία» όταν το φύλλο δεν έχει ήδη ημερομηνία
// Μόνο η επικεφαλίδα που σχεδίασες, χωρίς υπογραφές (Ημερήσια Διαταγή για εκτύπωση: οι υπογραφές είναι ήδη στη σελίδα)
export async function designMade(data: Buffer, s: AppState, form: SigForm, marks: MadeMark[], headId: string | null | undefined, dateText: string): Promise<Buffer> {
  const hd = headFor(s.settings, form, headId); if (!hd) return data;
  const wb = await Workbook.open(data);
  for (const m of marks) { if (wb.hasSheet(m.sheet)) await applyHead(wb, await wb.sheet(m.sheet), s, hd, { cols: m.cols, old: m.head, dates: m.date, dateText }); }
  return wb.save({ lowerOrd: true });
}
export async function signMade(data: Buffer, s: AppState, form: SigForm, marks: MadeMark[], over?: Sig[] | null, headId?: string | null, date?: ISODate): Promise<{ data: Buffer; warnings: string[]; layout: LayoutSheet[] }> {
  const wb = await Workbook.open(data); wb.widen = true; const warnings: string[] = [];
  const g = sigsOf(s, form, over); const list = g.sigs ?? g.def;
  const L = xlLook(s.settings); const st = list.length ? await wb.style({ font: L.font, sz: L.sz, b: true, h: 'center', v: 'center' }) : 0;
  const parts: SheetPart[] = [];
  const hd = headFor(s.settings, form, headId);
  for (const m0 of marks) {
    if (!wb.hasSheet(m0.sheet)) continue;
    const ws = await wb.sheet(m0.sheet); let m = m0; let hdone: HeadDone | null = null;
    if (hd) {
      const dateText = (m0.date[0] && ws.get(m0.date[0])) || (date ? (s.settings.place ? s.settings.place + ', ' : '') + hkDate(date) : '');
      const r = await applyHead(wb, ws, s, hd, { cols: m0.cols, old: m0.head, dates: m0.date, dateText }); hdone = r;
      m = { ...m0, head: r.head, date: r.date, title: m0.title.map(t => t.replace(/\d+$/, n => String(r.shift(+n)))), foot: r.shift(m0.foot) };
    }
    if (list.length) {
      const r = m.foot + 2; ws.set('A' + r, SIG_TAG).setStyle('A' + r, st);
      if (m.cols > 1) { for (let c = 2; c <= m.cols; c++) ws.setStyle(colName(c) + r, st); ws.addMerge('A' + r + ':' + colName(m.cols) + r); }
    }
    parts.push({ ws, key: m.key, tagOnly: true, designed: !!hd, more: [...(hdone ? headBlocks(wb, ws, hdone) : [blockOf(ws, 'head', m.head), blockOf(ws, 'date', m.date)]), blockOf(ws, 'title', m.title)] });
  }
  const layout = await signSheets(wb, parts, s, form, over, warnings);
  for (const p of parts) p.ws.markAll();
  return { data: await wb.save({ lowerOrd: true }), warnings, layout };
}

// Τα κελιά με κείμενο ενός κομματιού με άλλο μέγεθος, έντονα, πλάγια ή υπογράμμιση· στα κείμενα με μορφή ανά κομμάτι αλλάζει και το μέγεθός τους
async function restyle(wb: Workbook, ws: Sheet, b: Block, o: XlPart) {
  for (let r = b.r1; r <= b.r2; r++) for (let c = b.c1; c <= b.c2; c++) {
    const ref = colName(c) + r; const x = ws.raw(ref); if (!x) continue;
    ws.setStyle(ref, await wb.partStyle(x.s, o));
    if (o.sz && x.inner.includes('<r>')) ws.sizeRuns(ref, o.sz);
  }
}


// Η επικεφαλίδα που σχεδίασες στα έντυπα με template: αντικαθιστά τα κελιά της σημερινής κεφαλίδας (head) και του τόπου/ημερομηνίας (dates),
// όσο χώρο χρειάζεται τον παίρνει με νέες γραμμές πάνω από το περιεχόμενο (οι τύποι, οι περιοχές εκτύπωσης και τα νούμερα κατεβαίνουν μαζί).
// null: σημερινός κώδικας («Όπως σήμερα», άγνωστη επικεφαλίδα). Στήλες: όσες τυπώνονται (περιοχή εκτύπωσης, αλλιώς όσες έχουν κελιά)
async function designHead(wb: Workbook, ws: Sheet, s: AppState, form: SigForm, headId: string | null | undefined, head: string[], dates: string[], d: ISODate, insertAfter?: number): Promise<HeadDone | null> {
  const hd = headFor(s.settings, form, headId); if (!hd) return null;
  const cols = Math.max(1, Math.min(wb.printLastCol(ws.name), ws.lastCol()));
  const at = dates.find(r => ws.get(r) != null && String(ws.get(r)).trim() !== '');
  const dateText = at ? String(ws.get(at)) : (s.settings.place ? s.settings.place + ', ' : '') + hkDate(d);
  return applyHead(wb, ws, s, hd, { cols, old: head, dates, dateText, at: insertAfter });
}
// Οι γραμμές της κεφαλίδας ενός φύλλου με δύο λίστες: μόνο της πρώτης (όσες είναι κοντά στην κορυφή της)
const topHead = (refs: string[]) => { const rs = refs.map(r => splitRef(r).r); const m = Math.min(...rs); return refs.filter((_, i) => rs[i] - m <= 4); };

// ------------------------------------------------------------------ ΦΡΟΥΡΑ ΣΒΕΝ (δείγμα 01) και ΦΡΟΥΡΑ ΣΠΕΝ (φωτογραφία γραφέα)
export function punishedOn(s: AppState, d: ISODate): Status[] {
  return s.statuses.filter(x => x.type === 'PUN' && !x.pending && coversDay(x, d));
}
export function absentOn(s: AppState, d: ISODate): Status[] {
  // απόντες του εντύπου υπηρεσιών: άδειες, αναρρωτικές, νοσοκομείο (όχι οι εξοδούχοι)· όχι όποιος γυρίζει ως τις 14:00
  return s.statuses.filter(x => isAway(x, s.settings.lists) && TYPES[x.type].cat !== 'out' && coversDay(x, d) && !backBy(x, d, dutyMin(s.settings)));
}

// Πίνακες των δικών σου υπηρεσιών κάτω από τους πίνακες του εντύπου, ανά δύο δίπλα δίπλα (στις στήλες των δύο πρώτων
// πινάκων του εντύπου), με μία κενή γραμμή πριν από κάθε σειρά πινάκων. Επιστρέφει πόσες γραμμές μπήκαν.
interface ExtraAt { after: number; look: TableCols | null; left: TableCols; right: TableCols | null }
function frouraTablesInto(wb: Workbook, ws: Sheet, at0: ExtraAt, tabs: FrouraTable[]): number {
  if (!tabs.length) return 0;
  const lk = at0.look; const st = lk ? { aa: ws.style(lk.aa), name: ws.style(lk.name), hours: ws.style(lk.hours), note: ws.style(lk.note) } : { aa: null, name: null, hours: null, note: null };
  const groups: { t: FrouraTable; at: TableCols }[][] = [];
  const step = at0.right ? 2 : 1;
  for (let i = 0; i < tabs.length; i += step) groups.push([{ t: tabs[i], at: at0.left }, ...(at0.right && tabs[i + 1] ? [{ t: tabs[i + 1], at: at0.right }] : [])]);
  const height = (t: FrouraTable) => t.rows.reduce((a, x) => a + tableRowSpan(x), 0);
  const n = groups.reduce((a, g) => a + 2 + Math.max(...g.map(x => height(x.t))), 0);
  const after = at0.after; ws.insertRows(after, n, after + 1, wb);
  const put = (ref: string, v: string | null, style: number | null, keep = false) => { ws.set(ref, v, keep); if (style != null) ws.setStyle(ref, style); };
  // Α/Α «1ο» όπως γράφεται, όχι «1Ο» (Michael, 4/11)
  // ένα νούμερο σε rs γραμμές (μία ανά βάρδια): Α/Α, όνομα και ΠΑΡ/ΣΕΙΣ ενωμένα κάθετα, οι ώρες μία σε κάθε γραμμή
  const line = (at: TableCols, t: FrouraTable, r: number, v: { aa: string; name: string; hours: string[]; note: string }) => {
    const rs = Math.max(1, v.hours.length); const end = r + rs - 1;
    const last = colName(colNum(t.hours ? at.hours : at.note) - 1);
    for (let rr = r; rr <= end; rr++) {
      put(at.aa + rr, rr === r ? v.aa : null, st.aa, true); put(at.note + rr, rr === r ? v.note : null, st.note);
      for (let c = colNum(at.name); c <= colNum(last); c++) put(colName(c) + rr, rr === r && c === colNum(at.name) ? v.name : null, st.name);
      if (t.hours) put(at.hours + rr, v.hours[rr - r] || '', st.hours);
    }
    if (last !== at.name || end > r) ws.addMerge(at.name + r + ':' + last + end);
    if (end > r) { ws.addMerge(at.aa + r + ':' + at.aa + end); ws.addMerge(at.note + r + ':' + at.note + end); }
  };
  let r = after + 1;
  for (const g of groups) {
    r++;
    for (const { t, at } of g) {
      line(at, t, r, { aa: 'Α/Α', name: t.title, hours: ['ΩΡΕΣ'], note: 'ΠΑΡ/ΣΕΙΣ' });
      let rr = r + 1;
      for (const x of t.rows) { line(at, t, rr, { aa: x.n, name: x.name, hours: x.shifts && x.shifts.length > 1 ? x.shifts : [x.hours], note: '' }); rr += tableRowSpan(x); }
    }
    r += 1 + Math.max(...g.map(x => height(x.t)));
  }
  return n;
}

// Το φύλλο ενός εντύπου μέσα στο template: αυτό που διάλεξες, αλλιώς το πρώτο που έχει κάποιο από τα κείμενα του εντύπου
async function sheetWith(wb: Workbook, want: string | undefined, re: RegExp): Promise<string> {
  if (want && wb.hasSheet(want)) return want;
  const names = wb.sheetNames();
  for (const n of names) if (re.test(tnorm(n))) return n;
  for (const n of names) if (textCells(await wb.values(n, 60, 30)).some(x => re.test(x.t))) return n;
  return names[0];
}
// «ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΝ» → «ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΝ 12 ΟΚΤ 2026»· χωρίς άρθρο στο τέλος μπαίνει «ΤΗΝ»
const withDate = (raw: string, date: string, art = 'ΤΗΝ') => {
  const t = raw.replace(/\s+/g, ' ').trim().replace(/\s*\d{1,2}([/.\-]\d{1,2}[/.\-]\d{2,4}| [Α-ΩA-Zα-ω]{3,} \d{2,4})\s*$/, '').trim();
  return /(^|\s)(ΤΗΝ|ΤΗΣ|ΓΙΑ|ΣΤΙΣ|ΗΜΕΡΑΣ|ΗΜΕΡΟΜΗΝΙΑ:?)$/i.test(t) || !t ? (t + ' ' + date).trim() : t + ' ' + art + ' ' + date;
};
const refOf = (c: number, r: number) => colName(c) + r;

// Οι θέσεις της φρουράς στα κελιά του template: κάθε πίνακας παίρνει τις θέσεις του είδους του (θαλαμοφύλακες, οπλοφύλακες,
// μαγειρεία, σκοποί ή δική σου υπηρεσία με το όνομά της), με τη σειρά, μία σε κάθε νούμερο· οι σκοποί ανά ζεύγος, στο νούμερο
// της σκοπιάς τους («3η»). Ό,τι δεν βρίσκει θέση μπαίνει σε δικό του πίνακα από κάτω (frouraTables).
interface Seat { ref: string; t: FTable | null; n: FNum | null }
// over (Michael, 4/11): νούμερα που δεν χωρούν στα κουτιά του πίνακά τους· ο πίνακας μεγαλώνει προς τα κάτω (extendFroura)
function seatFroura(map: FrouraMap, posts: Post[], custom: Set<string> = new Set()): { seats: Map<string, Seat>; over: Map<FTable, Post[][]> } {
  const out = new Map<string, Seat>(); const over = new Map<FTable, Post[][]>();
  const kindOfPost = (x: Post, own: Set<string>) => (own.has('b:' + x.block) ? 'b:' + x.block : x.kind);
  const own = new Set(map.tables.map(t => t.kind).concat(map.single.map(x => x.kind)).filter(k => k.startsWith('b:')));
  // ένα νούμερο = οι θέσεις του ίδιου μπλοκ με το ίδιο rot ή grp (ζεύγος): κάθε είδος, όχι μόνο οι σκοποί
  const groupsOf = (ps: Post[]) => { const g: Post[][] = []; const at = new Map<string, number>(); for (const p of ps) { const k = p.block + '|' + groupKey(p); const i = at.get(k); if (i != null) g[i].push(p); else { at.set(k, g.length); g.push([p]); } } return g; };
  const kinds = [...new Set(posts.filter(x => x.k !== 'ly' && x.k !== 'dy').map(x => kindOfPost(x, own)))];
  for (const kind of kinds) {
    const ps = posts.filter(x => x.k !== 'ly' && x.k !== 'dy' && kindOfPost(x, own) === kind);
    const tabs = map.tables.filter(t => t.kind === kind);
    const singles: Seat[] = map.single.filter(x => x.kind === kind).map(x => ({ ref: refOf(x.c, x.r), t: null, n: null }));
    const slotsOf = (ts: FTable[]): Seat[] => ts.flatMap(t => t.nums.map(n => ({ ref: refOf(t.name, n.r), t, n })));
    // σκοποί: «3η» → το ζεύγος της 3ης σκοπιάς (αν τα νούμερα του εντύπου ταιριάζουν με των θέσεων)
    const numOf = (x: string) => Number((/^(\d+)/.exec(x) || [])[1] || NaN);
    const place = (groups: Post[][], slots: Seat[], ext: FTable | null) => {
      const byNum = kind === 'sk' && slots.some(sl => sl.n && groups.some(g => numOf(g[0].short) === numOf(sl.n!.label)));
      // δική σου υπηρεσία του ίδιου είδους (π.χ. «Θαλαμοφύλακες γ΄») δεν μπαίνει στον πίνακα του εντύπου: δικός της πίνακας από κάτω
      groups.forEach((g, i) => {
        const sl = byNum ? slots.find(x => x.n && numOf(x.n.label) === numOf(g[0].short)) : slots[i];
        if (sl) for (const p of g) out.set(p.k, sl);
        else if (ext && ext.aa != null && (kind.startsWith('b:') || !custom.has(g[0].block))) over.set(ext, [...(over.get(ext) || []), g]);
      });
    };
    const ids = [...new Set(ps.map(x => x.block))];
    // τόσα μπλοκ όσοι πίνακες (π.χ. α΄ και β΄ θαλαμοφύλακες): το καθένα στον δικό του πίνακα, αλλιώς με τη σειρά σε όλες τις θέσεις του είδους
    if (tabs.length && ids.length === tabs.length) ids.forEach((id, i) => place(groupsOf(ps.filter(x => x.block === id)), slotsOf([tabs[i]]), tabs[i]));
    else place(groupsOf(ps), [...slotsOf(tabs), ...singles], tabs.length ? tabs[tabs.length - 1] : null);
  }
  return { seats: out, over };
}
// Ο πίνακας μεγαλώνει προς τα κάτω (Michael, 4/11: «δεν γίνεται να κάνει extend τον πίνακα;»): μετά το τελευταίο κουτί μπαίνουν
// γραμμές με το ύψος και το στυλ του (ένα κουτί = ίδιες γραμμές), Α/Α και όνομα ενωμένα όπως στα άλλα κουτιά, και «5ο» στο Α/Α.
// Πίνακας δίπλα στις ίδιες γραμμές που δεν έχει δικό του κουτί μένει άδειος, χωρίς περίγραμμα. Επιστρέφει πόσες γραμμές μπήκαν.
function extendFroura(wb: Workbook, ws: Sheet, map: FrouraMap, over: Map<FTable, Post[][]>): { rows: number; stretched: Set<string> } {
  const last = (t: FTable) => t.nums[t.nums.length - 1];
  const byEnd = new Map<number, { R: number; h: number; tabs: { t: FTable; gs: Post[][] }[] }>();
  for (const [t, gs] of over) { const L = last(t); const E = L.r + L.h - 1; const x = byEnd.get(E) || { R: L.r, h: L.h, tabs: [] }; x.tabs.push({ t, gs }); byEnd.set(E, x); }
  const cols = (t: FTable) => [Math.min(t.aa ?? t.name, t.name), Math.max(t.name, t.hours ?? t.name, t.note ?? t.name)];
  const numOf = (x: string) => Number((/^(\d+)/.exec(x) || [])[1] || NaN);
  let total = 0; const stretchedTabs = new Set<string>();
  // από κάτω προς τα πάνω, να μη μετακινούνται οι γραμμές που δεν έχουν γίνει ακόμα
  for (const E of [...byEnd.keys()].sort((a, b) => b - a)) {
    const { R, h, tabs } = byEnd.get(E)!; const K = Math.max(...tabs.map(x => x.gs.length));
    const merges = ws.merges();
    const box = merges.filter(m => m.r1 >= R && m.r2 <= E && m.r2 > m.r1);   // Α/Α, όνομα, ΠΑΡ/ΣΕΙΣ ενωμένα κάθετα μέσα στο τελευταίο κουτί
    const stretched = (c1: number, c2: number) => merges.some(m => m.r1 <= E && m.r2 > E && m.c1 <= c2 && m.c2 >= c1);   // κουτί άλλου πίνακα που περνά πάνω από τη γραμμή
    for (let j = 0; j < K; j++) for (let i = h - 1; i >= 0; i--) ws.insertRows(E, 1, R + i, wb);
    total += K * h;
    for (let j = 0; j < K; j++) {
      const r0 = E + j * h + 1;
      const mine = new Set<FTable>();
      for (const { t, gs } of tabs) {
        if (j >= gs.length) continue; mine.add(t);
        const [c1, c2] = cols(t); const suf = (/\D+$/.exec(last(t).label)?.[0] || 'ο').toLowerCase();   // «5ο» όπως το «1ο» του template (η ετικέτα του χάρτη είναι κεφαλαία)
        const sk = t.kind === 'sk' && Number.isFinite(numOf(gs[j][0].short));
        ws.set(colName(t.aa!) + r0, (sk ? numOf(gs[j][0].short) : t.nums.length + j + 1) + suf, true);
        for (const m of box) if (m.c1 >= c1 && m.c2 <= c2) ws.addMerge(colName(m.c1) + (m.r1 + r0 - R) + ':' + colName(m.c2) + (m.r2 + r0 - R));
      }
      // άλλοι πίνακες στις ίδιες γραμμές: άδειοι, χωρίς περίγραμμα
      for (const u of map.tables) {
        if (mine.has(u)) continue;
        const [c1, c2] = cols(u);
        if ([...mine].some(m => cols(m)[0] <= c2 && cols(m)[1] >= c1)) continue;   // ίδιες στήλες με πίνακα που μεγαλώνει (π.χ. τα μαγειρεία κάτω από τους θαλαμοφύλακες)
        if (stretched(c1, c2)) { stretchedTabs.add(u.hr + ':' + u.name); continue; }   // κουτί που μεγάλωσε: οι ώρες του ξαναγράφονται
        ws.clearBox(c1, c2, r0, r0 + h - 1);
      }
    }
  }
  return { rows: total, stretched: stretchedTabs };
}

// sheet: φύλλο του template (Αρχεία Excel)· κενό = αυτό που έχει την «ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ» (ή τους πίνακες)
// Κάθε στοιχείο γράφεται εκεί που το έχει το template (tplmap.ts): κεφαλίδα, τίτλος, Λ/Υ, Δ/Υ, πίνακες, τιμωρημένοι και απόντες
// Ανενεργή υπηρεσία (Ρυθμίσεις › Υπηρεσίες): ο πίνακας ή η γραμμή της δεν μένει στο έντυπο. Ό,τι έχει δική του περιοχή (ορθογώνιο)
// στο template: πίνακας του οποίου το είδος έχει ανενεργό μπλοκ και δεν κάθισε σε αυτόν καμία θέση, ΤΑΕ, Λ/Υ, Δ/Υ. Αν η περιοχή είναι
// μόνη της στις γραμμές της σβήνονται οι γραμμές (μαζί με τις κενές που ακολουθούν αν από πάνω υπάρχει κενή) και ό,τι είναι από κάτω
// ανεβαίνει· αλλιώς (πίνακας δίπλα σε άλλον) αδειάζει μόνο η περιοχή. Καλείται όταν έχουν γραφτεί όλα· down() = πού πήγε μια γραμμή του template.
// trim: γραμμές (στις θέσεις που είναι τώρα) των κενών νούμερων που περισσεύουν (frouraTrim)· σβήνονται μαζί με τις υπόλοιπες
async function dropHiddenBlocks(wb: Workbook, ws: Sheet, name: string, map: FrouraMap, seats: Map<string, Seat>, blocks: BlockDef[], down: (r: number) => number, trim: number[] = []): Promise<DropOut> {
  const none: DropOut = { rows: [], boxes: [] };
  const hidden = blocks.filter(b => b.hidden && !b.keep);   // keep: ανενεργή που μένει στο έντυπο, άγραφη (οι διαγραμμένες, gone, δεν έχουν keep)
  // Λ/Υ και Δ/Υ ανενεργά ή διαγραμμένα το καθένα μόνο του (θέση κρυμμένη μέσα στο μπλοκ Λ/Υ-Δ/Υ)
  const lyOff = (k: string) => hidden.some(b => b.posts.some(p => p.k === k)) || blocks.some(b => b.kind === 'ly' && b.posts.some(p => p.k === k && p.hidden));
  if (!hidden.length && !lyOff('ly') && !lyOff('dy') && !trim.length) return none;
  const keyOf = (b: BlockDef) => (b.custom || !['ly', 'th', 'op', 'mg', 'sk', 'tae'].includes(b.kind) ? 'b:' + b.id : b.kind);
  const offKinds = new Set(hidden.map(keyOf));
  const used = new Set([...seats.values()].map(x => x.ref)), usedTabs = new Set([...seats.values()].map(x => x.t).filter(Boolean));
  const merges = ws.merges();
  const vals = await wb.values(name, 600, 40);
  const has = (r: number, c: number) => String(vals[r - 1]?.[c - 1] ?? '').trim() !== '';
  type Box = { r1: number; r2: number; c1: number; c2: number; spacer: boolean };
  const boxes: Box[] = [];
  const widen = (b: Box) => { for (let i = 0; i < 2; i++) for (const m of merges) if (m.r1 >= b.r1 && m.r2 <= b.r2 && m.c2 >= b.c1 && m.c1 <= b.c2) { b.c1 = Math.min(b.c1, m.c1); b.c2 = Math.max(b.c2, m.c2); } return b; };
  for (const t of map.tables) {
    if (!offKinds.has(t.kind) || usedTabs.has(t)) continue;
    const L = t.nums[t.nums.length - 1];
    boxes.push(widen({ r1: down(t.hr), r2: down(L.r + L.h - 1), c1: Math.min(t.aa ?? t.name, t.name), c2: Math.max(t.name, t.hours ?? t.name, t.note ?? t.name), spacer: true }));
  }
  for (const x of map.single) {
    if (!offKinds.has(x.kind) || used.has(refOf(x.c, x.r))) continue;
    const r = down(x.r); let c1 = x.c; for (let c = Math.max(1, x.c - 4); c < x.c; c++) if (has(r, c)) { c1 = c; break; }   // η ετικέτα είναι αριστερά από το όνομα
    boxes.push(widen({ r1: r, r2: r, c1, c2: x.c, spacer: false }));
  }
  const ly = lyOff('ly'), dy = lyOff('dy');
  for (const [on, cell] of [[ly, map.ly], [dy, map.dy]] as const) if (on && cell) boxes.push(widen({ r1: down(cell.r), r2: down(cell.r), c1: cell.c, c2: cell.c, spacer: false }));
  if (!boxes.length && !trim.length) return none;
  // «μόνη της»: στις γραμμές της δεν υπάρχει τίποτα έξω από τις περιοχές που φεύγουν (ούτε συγχώνευση που περνά έξω από αυτές)
  let alone = boxes.slice();
  for (let again = true; again;) {
    again = false;
    for (const b of alone.slice()) {
      const inAny = (r: number, c: number) => alone.some(x => r >= x.r1 && r <= x.r2 && c >= x.c1 && c <= x.c2);
      let ok = true;
      for (let r = b.r1; r <= b.r2 && ok; r++) for (let c = 1; c <= 40 && ok; c++) if (has(r, c) && !inAny(r, c)) ok = false;
      for (const m of merges) if (ok && m.r2 >= b.r1 && m.r1 <= b.r2 && !alone.some(x => m.r1 >= x.r1 && m.r2 <= x.r2 && m.c1 >= x.c1 && m.c2 <= x.c2)) ok = false;
      if (!ok) { alone = alone.filter(x => x !== b); again = true; }
    }
  }
  const gone = new Set<number>();
  for (const b of alone) {
    for (let r = b.r1; r <= b.r2; r++) gone.add(r);
    const blank = (r: number) => r >= 1 && !merges.some(m => r >= m.r1 && r <= m.r2) && Array.from({ length: 40 }, (_, i) => has(r, i + 1)).every(v => !v);
    if (b.spacer && b.r1 > 1 && blank(b.r1 - 1)) for (let r = b.r2 + 1; blank(r) && !alone.some(x => x !== b && r >= x.r1 && r <= x.r2); r++) gone.add(r);
  }
  for (const r of trim) gone.add(r);
  const rows = [...gone].sort((a, b) => b - a);
  // ο πρώτος έλεγχος αποτυγχάνει πριν αλλάξει κάτι (φύλλο με πίνακα Excel ή σχέδιο): τότε αδειάζουν οι περιοχές
  const done = rows.length > 0 && ws.deleteRow(rows[0], wb);
  if (done) for (const r of rows.slice(1)) ws.deleteRow(r, wb);
  const rest = done ? boxes.filter(b => !alone.includes(b)) : boxes;
  // οι περιοχές που μένουν πάνω από γραμμές που σβήστηκαν: οι γραμμές τους μετακινούνται
  const up = (r: number) => r - (done ? rows.filter(x => x < r).length : 0);
  for (const b of rest) ws.clearBox(b.c1, b.c2, up(b.r1), up(b.r2));
  return { rows: done ? rows : [], boxes: rest };
}
// Τι άλλαξε: οι γραμμές που σβήστηκαν και οι περιοχές που άδειασαν (με τις γραμμές όπως ήταν πριν σβηστούν οι άλλες)
interface DropOut { rows: number[]; boxes: { r1: number; r2: number; c1: number; c2: number }[] }
// Ref κελιού πριν τη διαγραφή → ref μετά (ή null αν το κελί έφυγε ή άδειασε)
const afterDrop = (ref: string, d: DropOut): string | null => {
  const { c, r } = splitRef(ref);
  if (d.rows.includes(r) || d.boxes.some(b => r >= b.r1 && r <= b.r2 && c >= b.c1 && c <= b.c2)) return null;
  return colName(c) + (r - d.rows.filter(x => x < r).length);
};
// Βασική υπηρεσία που μετονομάστηκε (Michael, 1/12: «το έντυπο να ακολουθεί τις υπηρεσίες πιστά»): ο τίτλος του πίνακα γίνεται το όνομά της.
// Μόνο για πίνακα που τον γεμίζει ένα μόνο βασικό μπλοκ· αν το όνομα είναι το προεπιλεγμένο (ή το ίδιο με τον τίτλο), το template μένει όπως είναι.
function frouraTitles(map: FrouraMap, seats: Map<string, Seat>, posts: Post[], blocks: BlockDef[], base: string): Map<FTable, string> {
  const out = new Map<FTable, string>();
  const defs = base === 'spen' ? DEFAULT_BLOCKS_SPEN : DEFAULT_BLOCKS;
  for (const t of map.tables) {
    const ids = new Set(posts.filter(x => seats.get(x.k)?.t === t).map(x => x.block));
    if (ids.size !== 1) continue;
    const b = blocks.find(x => x.id === [...ids][0]); const def = b && defs.find(x => x.id === b.id);
    const nm = b?.name.replace(/\s+/g, ' ').trim();
    if (!b || b.custom || !def || !nm || nm === def.name || tnorm(nm) === tnorm(t.title)) continue;
    out.set(t, nm);
  }
  return out;
}
// Κενά νούμερα στο τέλος ενός πίνακα (λιγότερες θέσεις από τα νούμερα του template): οι γραμμές τους φεύγουν, αρκεί να μην έχουν
// τίποτα άλλο (πίνακας δίπλα που τα χρειάζεται, κείμενο, συγχώνευση που περνά έξω)· αλλιώς μένουν όπως πάντα. Επιστρέφει γραμμές του template.
function frouraTrim(map: FrouraMap, seats: Map<string, Seat>, vals: XlValue[][], merges: { r1: number; r2: number; c1: number; c2: number }[]): number[] {
  const used = new Set<FNum>(), seated = new Set<FTable>();
  for (const st of seats.values()) { if (st.n) used.add(st.n); if (st.t) seated.add(st.t); }
  const free = new Map<FNum, FTable>();
  for (const t of map.tables) if (seated.has(t)) for (let i = t.nums.length - 1; i >= 1 && !used.has(t.nums[i]); i--) free.set(t.nums[i], t);
  const all = map.tables.flatMap(t => t.nums.map(n => ({ n, t })));
  const cols = (t: FTable) => [Math.min(t.aa ?? t.name, t.name), Math.max(t.name, t.hours ?? t.name, t.note ?? t.name)];
  const rows = new Set<number>();
  for (const n of free.keys()) {
    const r1 = n.r, r2 = n.r + n.h - 1;
    const touch = all.filter(x => x.n.r <= r2 && x.n.r + x.n.h - 1 >= r1);
    if (!touch.every(x => free.has(x.n))) continue;
    const cs = touch.map(x => cols(x.t)); const c1 = Math.min(...cs.map(c => c[0])), c2 = Math.max(...cs.map(c => c[1]));
    let ok = !merges.some(m => m.r2 >= r1 && m.r1 <= r2 && (m.r1 < r1 || m.r2 > r2));
    for (let r = r1; r <= r2 && ok; r++) for (let c = 1; c <= 40 && ok; c++) if ((c < c1 || c > c2) && String(vals[r - 1]?.[c - 1] ?? '').trim() !== '') ok = false;
    if (ok) for (let r = r1; r <= r2; r++) rows.add(r);
  }
  return [...rows];
}
export async function fillFroura(tpl: Buffer, s: AppState, d: ISODate, phase: Phase = s.settings.phase || 'sven', sheet?: string, sigs?: Sig[] | null, headId?: string | null, cellMap?: CellMap | null): Promise<ExportResult> {
  s = stateOn(s, phase, d);   // υπηρεσίες με ημερομηνίες (BlockDef.from/to): εκτός ημερομηνιών δεν μπαίνουν στο έντυπο της μέρας
  // χάρτης προτύπου (cellMap.ts): έντυπο άλλης μονάδας με χάρτη γεμίζει μόνο στα κελιά του χάρτη
  const cm = await fillByMap(tpl, s, d, 'services', phase, cellMap);
  if (cm && 'stop' in cm) throw new TemplateError(cm.stop);
  if (cm) return { name: frouraName(s.settings, phase, d), ...cm };
  // κατάσταση υπηρεσιών της μονάδας σε λίστα (Αντιστοίχιση… στο έντυπο ΦΡΟΥΡΑ): αν υπάρχει αποθηκευμένη αντιστοίχιση για αυτό το αρχείο γεμίζει με αυτήν, αλλιώς ό,τι ήταν πάντα
  if (s.settings.tplProfiles?.length) {
    const ad = await listsFill(tpl, s, d, { kind: 'services', sigs });
    if (ad) return { name: frouraName(s.settings, phase, d), data: ad.data, warnings: ad.warnings, sheet: ad.sheet };
  }
  // οι στήλες φαρδαίνουν όσο χρειάζεται: το έντυπο τυπώνεται σε μία σελίδα (fitToPage), απλώς λίγο μικρότερο
  const wb = await Workbook.open(tpl); wb.widen = true; await unitWords(wb, s);
  const name = await sheetWith(wb, sheet, /^ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ|^ΘΑΛΑΜΟΦΥΛΑΚ|^ΦΡΟΥΡΑ/);
  const ws = await wb.sheet(name); const pm = seatMap(s);
  const warnings: string[] = [];
  const blocks = blocksOf(s.settings, phase);
  const ownNames: Record<string, string> = {};
  for (const b of blocks) if (b.custom || !['ly', 'th', 'op', 'mg', 'sk', 'tae'].includes(b.kind)) ownNames[tnorm(b.name)] = 'b:' + b.id;
  let vals = await wb.values(name, 400, 40); const raw = (c: TCell) => String(vals[c.r - 1]?.[c.c - 1] ?? '');
  let map = mapFroura(vals, ws.merges(), ownNames);
  const g = s.guards[d] || {};
  const posts = postsOf(s.settings); const custom = new Set(blocks.filter(b => b.custom).map(b => b.id)); let seated = seatFroura(map, posts, custom);
  // Έντυπο που δεν είναι της εφαρμογής (Michael, 4/12): όταν οι πίνακές του έχουν θέση για λιγότερες από τις μισές βασικές θέσεις, η εφαρμογή
  // δεν ξέρει το αρχείο. Δεν γράφει τίποτα: αλλιώς θα έβαζε δική της κεφαλίδα και δικούς της πίνακες μέσα στο έντυπο της μονάδας.
  const std = posts.filter(x => x.k !== 'ly' && x.k !== 'dy' && !custom.has(x.block));
  const held = new Set<string>(seated.seats.keys()); seated.over.forEach(gs => gs.forEach(grp => grp.forEach(x => held.add(x.k))));
  const fit = std.filter(x => held.has(x.k)).length;
  if (std.length && fit * 2 < std.length) throw new UnknownFormError('Το αρχείο δεν είναι το έντυπο υπηρεσιών της εφαρμογής: βρέθηκαν κελιά για ' + fit + ' από τις ' + std.length + ' θέσεις. Η εφαρμογή δεν έγραψε τίποτα, για να μη χαλάσει το έντυπο. Αν είναι έντυπο άλλης μονάδας, πες στην εφαρμογή τι μπαίνει σε κάθε κελί: «Χάρτης…» στα Αρχεία Excel › Έντυπα. Αλλιώς πάτα «Προεπιλογή» για το έντυπο της εφαρμογής.');
  // νούμερα πέρα από τα κουτιά του template: ο πίνακας μεγαλώνει προς τα κάτω και ξαναδιαβάζεται (Michael, 4/11)
  let stretched = new Set<string>();
  const ext = seated.over.size ? extendFroura(wb, ws, map, seated.over) : null;
  if (ext?.rows) {
    stretched = ext.stretched; vals = await wb.values(name, 400, 40); map = mapFroura(vals, ws.merges(), ownNames); seated = seatFroura(map, posts, custom);
  }
  const seats = seated.seats; const tplMerges = ws.merges();   // συγχωνεύσεις στις γραμμές του template, πριν μπουν γραμμές
  // γραμμές που μπαίνουν (σε γραμμές του template): down() = πού πήγε μια γραμμή του template
  const ins: { after: number; n: number }[] = [];
  const down = (r: number) => r + ins.filter(x => x.after < r).reduce((a, x) => a + x.n, 0);
  const insert = (after: number, n: number, tpl0 = after) => { if (n <= 0) return; ws.insertRows(down(after), n, down(tpl0), wb); ins.push({ after, n }); };
  // νούμερα με άλλο πλήθος βαρδιών: στους πίνακες με ΩΡΕΣ που είναι δίπλα δίπλα με ίδιες γραμμές, μπαίνουν γραμμές μέσα στο
  // κουτί (το όνομα, το Α/Α και οι ΠΑΡ/ΣΕΙΣ μεγαλώνουν μαζί) ή όσες περισσεύουν κρύβονται· αλλιώς οι ώρες χωράνε στις γραμμές του
  const allNums = map.tables.flatMap(t => t.nums);
  const rowsOf = new Map<number, { h: number; aligned: boolean; need: number | null }>();
  for (const t of map.tables) for (const n of t.nums) {
    if (rowsOf.has(n.r)) continue;
    const touch = allNums.filter(m => m.r <= n.r + n.h - 1 && m.r + m.h - 1 >= n.r);
    rowsOf.set(n.r, { h: n.h, aligned: touch.every(m => m.r === n.r && m.h === n.h), need: null });
  }
  const shiftsOwn = (id: string) => dutyStartOf(s.settings) !== DEFAULT_DUTY_START || hasShift(blocks.find(b => b.id === id)?.shift);
  // νούμερο χωρίς καμία δική μου βάρδια (slots null) σε υπηρεσία του εντύπου: οι ώρες του template σβήνονται, δεν μένουν οι παλιές
  const slotsOf = (x: Post) => x.slots || (x.rot != null && hasShift(blocks.find(b => b.id === x.block)?.shift) ? [] : null);
  for (const x of posts) { const st = seats.get(x.k); const sl = slotsOf(x); if (!st?.n || !st.t?.hours || !sl) continue; const k = rowsOf.get(st.n.r)!; k.need = Math.max(k.need || 1, sl.length); }
  const grow = [...rowsOf.entries()].filter(([, k]) => k.aligned && k.need != null && k.need !== k.h).sort((a, b) => a[0] - b[0]);
  for (const [r, k] of grow) if (k.need! > k.h) insert(k.h >= 2 ? r + k.h - 2 : r, k.need! - k.h);
  for (const [r, k] of grow) for (let j = k.need!; j < k.h; j++) ws.setRowHidden(down(r) + j);
  const at = (ref: string) => { const m = /^([A-Z]+)(\d+)$/.exec(ref)!; return m[1] + down(+m[2]); };
  // κεφαλίδα: στα κελιά του template· αν έχει λιγότερες γραμμές, οι υπόλοιπες στα κενά κελιά από κάτω (πάνω από τον τίτλο)
  const head = headCells(map.head, map.title?.r ?? map.ly?.r ?? 0, (r, c) => ws.get(refOf(c, r)) != null);
  s.settings.unit.forEach((u, i) => { const h = head[i]; if (h && (i < map.head.length || u)) ws.set(refOf(h.c, h.r), u); });
  if (map.title) ws.set(refOf(map.title.c, map.title.r), withDate(raw(map.title), titleDate(d, true)));
  else warnings.push('Το template δεν έχει τίτλο «ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ»: η ημερομηνία δεν γράφτηκε');
  const p = (k: string) => (g[k] ? pm.get(g[k]) : undefined);
  for (const [k, cell, l] of [['ly', map.ly, 'Λ/Υ'], ['dy', map.dy, 'Δ/Υ']] as const) {
    if (!cell) { if (p(k)) warnings.push('Το template δεν έχει «' + l + ':»: ο ' + l + ' δεν γράφτηκε'); continue; }
    const t = (raw(cell) || l + ':').replace(/\s+$/, ''); const lab = t.includes(':') ? t.slice(0, t.indexOf(':') + 1) : t + ':';
    ws.set(refOf(cell.c, cell.r), lab + ' ' + (p(k) ? lyLine(p(k)!) : ''));
  }
  const pos: Record<string, string> = {}; seats.forEach((st, k) => { pos[k] = st.ref; });
  const lay = frouraLayout(s, d, phase, pos);
  for (const k of lay.foreign) {
    const x = postBy(s, k); const ob = x && blocks.find(b => b.id === x.block); const off = ob?.hidden;
    warnings.push(off ? 'Η υπηρεσία ' + x!.label + (ob!.gone ? ' έχει διαγραφεί (Ρυθμίσεις › Υπηρεσίες) και δεν γράφτηκε' : ' είναι ανενεργή (Ρυθμίσεις › Υπηρεσίες) και δεν γράφτηκε') : 'Η θέση ' + (x?.label || k) + ' δεν ανήκει στη ΦΡΟΥΡΑ ' + phaseName(s.settings, phase) + ' και δεν γράφτηκε');
  }
  lay.cells.forEach((names, ref) => { if (names.length) ws.set(at(ref), names.join('\n')); });
  // ώρες των νούμερων με βάρδιες: στη στήλη ΩΡΕΣ του πίνακα, μία γραμμή ανά βάρδια. Με τις βάρδιες του εντύπου (2 ώρες από
  // τις 14:00) μένουν όπως είναι στο template, εκτός αν το template δεν τις έχει γραμμένες.
  const done = new Set<string>();
  for (const x of posts) {
    const st = seats.get(x.k); const sl = slotsOf(x); if (!st?.t?.hours || !st.n || !sl || done.has(st.ref)) continue;
    const k = rowsOf.get(st.n.r)!; const resized = k.aligned && k.need != null && k.need !== k.h;
    const blank = Array.from({ length: st.n.h }, (_, j) => ws.get(refOf(st.t!.hours!, down(st.n!.r) + j))).every(v => v == null || !String(v).trim());
    if (!shiftsOwn(x.block) && !resized && !blank && !stretched.has(st.t.hr + ':' + st.t.name)) continue; done.add(st.ref);
    const n = resized ? k.need! : st.n.h;
    const hs = resized || sl.length <= n ? Array.from({ length: n }, (_, j) => sl[j] || '') : rowsN(sl, n);
    hs.forEach((h, j) => ws.set(refOf(st.t!.hours!, down(st.n!.r) + j), h));
  }
  // δικές σου υπηρεσίες χωρίς θέση στο template: πίνακες κάτω από τους πίνακες του εντύπου, στις στήλες των δύο πρώτων
  const firstRow = map.tables.length ? Math.min(...map.tables.map(t => t.hr)) : 0;
  const lr = map.tables.filter(t => t.hr === firstRow).sort((a, b) => a.name - b.name);
  const colsOf = (t: FTable): TableCols => { const aa = t.aa ?? Math.max(1, t.name - 1); const name = t.aa == null && t.name === aa ? t.name + 1 : t.name; const hours = t.hours ?? (t.note ?? name + 1); return { aa: colName(aa), name: colName(name), hours: colName(hours), note: colName(t.hours == null ? hours + (t.note == null ? 0 : 1) : t.note ?? hours + 1) }; };
  const left = lr[0] ? colsOf(lr[0]) : { aa: 'B', name: 'C', hours: 'D', note: 'E' };
  const right = lr[1] ? colsOf(lr[1]) : null;
  const look = lr[0] ? (() => { const r = down(lr[0].nums[0].r); return { aa: left.aa + r, name: left.name + r, hours: left.hours + r, note: left.note + r }; })() : null;
  const after = map.bottom || Math.max(map.dy?.r || 0, map.ly?.r || 0, map.title?.r || 0, ...map.head.map(h => h.r)) + 1;
  const tabs = frouraTables(s, lay, phase);
  const added = frouraTablesInto(wb, ws, { after: down(after), look, left, right }, tabs);
  if (added) ins.push({ after, n: added });
  // τιμωρημένοι και απόντες: στις στήλες του πίνακά τους· όσοι δεν χωράνε στις έτοιμες γραμμές παίρνουν νέες (με την αρίθμηση)
  const pun = punishedOn(s, d).map(x => ({ x, p: pm.get(x.pid)! })).filter(y => y.p).sort((a, b) => byName(a.p, b.p));
  const abs = absentOn(s, d).map(x => ({ x, p: pm.get(x.pid)! })).filter(y => y.p).sort((a, b) => byName(a.p, b.p));
  const lists: { l: FList; rows: { name: string; kind: string; from: string; to: string; note: string }[] }[] = [];
  for (const [l, data, what] of [[map.pun, pun, 'ΤΙΜΩΡΗΜΕΝΟΙ'], [map.abs, abs, 'ΑΠΟΝΤΕΣ']] as const) {
    const rows = data.map(({ x, p: q }) => ({ name: dutyName(q), kind: what === 'ΤΙΜΩΡΗΜΕΝΟΙ' ? norm(x.kind || 'Ποινή') : absenceOf(x), from: dm(x.from), to: x.open ? '' : dm(x.to), note: x.note || '' }));
    if (l) lists.push({ l, rows }); else if (rows.length) warnings.push('Το template δεν έχει πίνακα «' + what + '»: ' + rows.length + ' δεν γράφτηκαν');
  }
  const byFirst = [...new Set(lists.map(x => x.l.first))].sort((a, b) => a - b);
  for (const f of byFirst) {
    const grp = lists.filter(x => x.l.first === f);
    const ready = Math.min(...grp.map(x => x.l.ready)); const need = Math.max(...grp.map(x => x.rows.length));
    const top = down(f);
    if (need > ready) insert(f + ready - 1, need - ready);
    for (let i = 0; i < Math.max(need, ready); i++) {
      const r = top + i;
      for (const { l, rows } of grp) {
        const c = l.cols; const set = (cc: number | undefined, v: string | number) => { if (cc != null && !ws.hasFormula(refOf(cc, r))) ws.set(refOf(cc, r), v); };
        if (i < Math.max(need, l.ready)) set(c.aa, i + 1);
        const x = rows[i]; if (!x) continue;
        set(c.name, x.name); set(c.kind, x.kind); set(c.from, x.from); set(c.to, x.to); set(c.note, x.note);
      }
    }
  }
  // δικό σου έντυπο υπηρεσιών: το φύλλο του template («ΦΡΟΥΡΑ ΣΒΕΝ») παίρνει το όνομά του
  // μετονομασμένες βασικές υπηρεσίες: ο τίτλος του πίνακα· κενά νούμερα που περισσεύουν: οι γραμμές τους φεύγουν
  frouraTitles(map, seats, posts, blocks, phaseBase(s.settings, phase)).forEach((nm, t) => ws.set(refOf(t.name, down(t.hr)), nm));
  const trim = frouraTrim(map, seats, vals, tplMerges).map(down);
  const dropped = await dropHiddenBlocks(wb, ws, name, map, seats, blocks, down, trim);
  const base = phaseBase(s.settings, phase);
  const shName = base !== phase && name === 'ΦΡΟΥΡΑ ' + PHASE_NAME[base] ? wb.renameSheet(name, 'ΦΡΟΥΡΑ ' + phaseName(s.settings, phase)) : name;
  const headRefs = head.slice(0, Math.max(map.head.length, s.settings.unit.filter(Boolean).length)).map(h => refOf(h.c, h.r));
  const dh = await designHead(wb, ws, s, 'froura', headId, headRefs, [], d);
  const layout = await signSheets(wb, [{ ws, key: 'main', designed: !!dh, more: dh ? headBlocks(wb, ws, dh) : [blockOf(ws, 'head', headRefs)] }], s, 'froura', sigs, warnings);
  const empty = [...lay.cells].filter(([, names]) => !names.length).map(([ref]) => afterDrop(at(ref), dropped)).filter((x): x is string => !!x);
  return { name: frouraName(s.settings, phase, d), data: await wb.save({ lowerOrd: true }), warnings, layout, sheet: shName, empty };
}
// Τα κελιά της κεφαλίδας: του template, και (αν έχει λιγότερες από 3) τα κενά από κάτω της, πάνω από τη γραμμή stop
function headCells(head: { r: number; c: number }[], stop: number, busy: (r: number, c: number) => boolean): { r: number; c: number }[] {
  const out = [...head];
  while (out.length && out.length < 3) { const l = out[out.length - 1]; const r = l.r + 1; if ((stop && r >= stop) || busy(r, l.c)) break; out.push({ r, c: l.c }); }
  return out;
}
// Βάρδιες σε n γραμμές: λιγότερες αφήνουν κενό, περισσότερες μπαίνουν μαζί («14:00-16:00 · 22:00-00:00»)
function rowsN(sl: string[], n: number): string[] {
  if (sl.length <= n) return Array.from({ length: n }, (_, i) => sl[i] || '');
  const k = Math.ceil(sl.length / n); return Array.from({ length: n }, (_, i) => sl.slice(i * k, i * k + k).join(' · '));
}

// ------------------------------------------------------------------ ΗΚΑΙ (δείγμα 15)
// στήλες ανά είδος κωλυομένων/απόντων (τα κλειδιά του hkaiCounts)
const HK_KEYS = ['yp', 'ey', 'tim', 'bl', 'os', 'mag', 'sid', 'kin', 'ka', 'an', 'eid', 'nos', 'prat', 'adik', 'fp', 'fyl', 'apal', 'ekp', 'allh'];
export class TemplateError extends Error {}
// το αρχείο δεν είναι έντυπο της εφαρμογής και δεν έχει χάρτη ή αντιστοίχιση: η εξαγωγή σταματά και δεν γράφει τίποτα (Michael, 4/12)
export class UnknownFormError extends TemplateError {}
// front/back: φύλλα μπροστινής και πίσω σελίδας (κενά: όποιο μοιάζει περισσότερο)· map: πού μπαίνει κάθε αριθμός· χωρίς
// αυτό βρίσκεται από τα κείμενα του εντύπου (detectHkai) και από πάνω ό,τι διόρθωσες (cells, Αρχεία Excel → ΗΚΑΙ)
// Η πίσω σελίδα από τις ετικέτες της (tplmap.ts): «1. ΕΓΓΡΑΦΕΣ:» … «6. ΛΟΙΠΑ:», «Υπαξιωματικοί:», φρουρές, οχήματα
type HkaiOpts = { front?: string; back?: string; map?: HkaiMap; cells?: Partial<HkaiMap>; sigs?: Sig[] | null; headId?: string | null; cellMap?: CellMap | null };   // cellMap: ο χάρτης προτύπου που διάλεξε το main για αυτό το αρχείο (cellFill.ts fillByMap use)
// Μηχανή προσαρμογής: αν το template της μονάδας έχει αποθηκευμένη αντιστοίχιση («Πρότυπο μονάδας») και η παλιά διαδρομή δεν το γεμίζει ολόκληρο
// (δικές του στήλες ή γραμμές, τύποι που μετρούν άλλο φύλλο, σύνολα που έγιναν αριθμοί), γεμίζει με το fillAdaptive. Αλλιώς ό,τι ήταν πάντα (τα έτοιμα templates, byte-identical).
export async function fillHkai(tpl: Buffer, s: AppState, d: ISODate, opts: HkaiOpts = {}): Promise<ExportResult> {
  const cells = cleanHkaiCells(opts.cells).cells;   // άκυρες τιμές (π.χ. «2») δεν μετρούν ως διορθώσεις
  // χάρτης προτύπου (cellMap.ts): έντυπο άλλης μονάδας με χάρτη γεμίζει μόνο στα κελιά του χάρτη
  const cm = await fillByMap(tpl, s, d, 'hkai', undefined, opts.cellMap);
  if (cm && 'stop' in cm) throw new TemplateError(cm.stop);
  if (cm) return { name: fileNameOf(s.settings, 'hkai', d), ...cm };
  if (s.settings.tplProfiles?.length || await foreignBack(tpl)) {
    const ad = await hkaiAdaptive(tpl, s, d, { front: opts.front, cells, sigs: opts.sigs });
    if (ad) return { name: fileNameOf(s.settings, 'hkai', d), data: ad.data, warnings: ad.warnings, ...(ad.sheet ? { sheet: ad.sheet } : {}) };
  }
  try { return await fillHkaiClassic(tpl, s, d, opts); }
  catch (e) {
    // το αρχείο δεν είναι η ΗΚΑΙ της εφαρμογής: γεμίζει μόνο αν έχει αποθηκευμένη αντιστοίχιση («Αντιστοίχιση…»), αλλιώς η εξαγωγή σταματά
    if (e instanceof UnknownFormError) {
      const ad = s.settings.tplProfiles?.length ? await hkaiAdaptive(tpl, s, d, { front: opts.front, sigs: opts.sigs, force: true }) : null;
      if (!ad?.profile) throw e;
      return { name: fileNameOf(s.settings, 'hkai', d), data: ad.data, warnings: ad.warnings, ...(ad.sheet ? { sheet: ad.sheet } : {}) };
    }
    // Έντυπο άλλης μονάδας με κελί που έχει τύπο εκεί που γράφει η παλιά διαδρομή: δεν σταματά με λάθος,
    // γεμίζει η μηχανή προσαρμογής από όσα αναγνωρίζει στο ίδιο το έντυπο (το ίδιο που δείχνει η οθόνη «Αντιστοίχιση…»)
    if (e instanceof TemplateError || !/έχει τύπο και δεν αλλάζει|^Λάθος κελί/.test((e as Error)?.message || '') || cells) throw e;   // «έχασε τύπους» μένει λάθος (το έντυπο της εφαρμογής χωρίς τύπους)
    const ad = await hkaiAdaptive(tpl, s, d, { front: opts.front, sigs: opts.sigs, force: true });
    if (!ad) throw e;
    return { name: fileNameOf(s.settings, 'hkai', d), data: ad.data, warnings: ad.warnings, ...(ad.sheet ? { sheet: ad.sheet } : {}) };
  }
}
async function fillHkaiClassic(tpl: Buffer, s: AppState, d: ISODate, opts: HkaiOpts = {}): Promise<ExportResult> {
  const wb = await Workbook.open(tpl); await unitWords(wb, s);
  const names = wb.sheetNames(); const place = s.settings.place;
  const own = [...hkRowsOf(s.settings.lists).own], hkNames = s.settings.lists?.hkNames;
  const det = new Map<string, ReturnType<typeof detectHkai>>();
  for (const n of names) det.set(n, detectHkai({ name: n, rows: await wb.values(n, 120, 40) }, place, own, hkNames));
  const frName = opts.front && wb.hasSheet(opts.front) ? opts.front : [...names].sort((a, b) => det.get(b)!.found - det.get(a)!.found)[0];
  // αρχείο χωρίς γραμμές βαθμών (Δυναμολόγιο, υπηρεσίες, κενό): όχι αριθμοί στις θέσεις του δείγματος ενός ξένου φύλλου (έλεγχος 25/11)
  if (!opts.map && !cleanHkaiCells(opts.cells).cells && Math.max(...names.map(n => det.get(n)!.found)) < 3)
    throw new TemplateError('Το αρχείο δεν μοιάζει με ' + reportOf(s.settings) + ': δεν βρέθηκαν οι γραμμές των βαθμών (Επίλαρχοι, Λοχίες, Στρατιώτες…). Διάλεξε το σωστό αρχείο στα Αρχεία Excel › Template.');
  // Έντυπο που δεν είναι η ΗΚΑΙ της εφαρμογής (Michael, 4/12): η ΗΚΑΙ της εφαρμογής έχει τίτλο, γραμμές βαθμών, στήλες καταστάσεων και στήλη συνόλου.
  // Χωρίς αυτά η εφαρμογή δεν ξέρει το αρχείο και δεν γράφει τίποτα: αλλιώς θα άλλαζε ετικέτες γραμμών και θα έβαζε γραμμές σε ξένο έντυπο.
  if (!opts.map && !cleanHkaiCells(opts.cells).cells) {
    const dm0 = det.get(frName)!.map; const nRows = Object.values(dm0.rows).filter(r => r > 0).length; const nCols = Object.keys(dm0.cols).length;
    if (!dm0.title || nRows < 3 || nCols < 3 || !['sum', 'sumK', 'sumA', 'avail'].some(k => dm0.cols[k]))
      throw new UnknownFormError('Το αρχείο δεν είναι η ' + reportOf(s.settings) + ' της εφαρμογής: δεν βρέθηκαν μαζί ο τίτλος, οι γραμμές των βαθμών, οι στήλες και τα σύνολά της. Η εφαρμογή δεν έγραψε τίποτα, για να μη χαλάσει το έντυπο. Αν είναι έντυπο άλλης μονάδας, πες στην εφαρμογή τι σημαίνει κάθε επικεφαλίδα του: «Χάρτης…» στα Αρχεία Excel › Έντυπα. Αλλιώς πάτα «Προεπιλογή» για το έντυπο της εφαρμογής.');
  }
  const backRe = /^\d\s*\.?\s*ΕΓΓΡΑΦΕΣ|^ΧΟΡΗΓΟΥΜΕΝΕΣ ΦΡΟΥΡΕΣ|^ΟΡΓΑΝΑ ΥΠΗΡΕΣΙΑΣ|^ΑΠΟΦΑΣΕΙΣ/;
  let bkName = opts.back && wb.hasSheet(opts.back) ? opts.back : undefined;
  if (!bkName) for (const n of names) if (textCells(await wb.values(n, 120, 40)).some(x => backRe.test(x.t))) { bkName = n; break; }
  if (!bkName) bkName = names.find(n => n !== frName && det.get(n)!.found === 0) || frName;
  const fr = await wb.sheet(frName); const bk = await wb.sheet(bkName);
  const { cells: c, bad: badCells } = cleanHkaiCells(opts.cells); const m0 = opts.map || det.get(frName)!.map;
  const m: HkaiMap = { title: c?.title || m0.title, date: c?.date || m0.date, rows: { ...m0.rows, ...(c?.rows || {}) }, cols: { ...m0.cols, ...(c?.cols || {}) } };
  const pm = seatMap(s); const warnings: string[] = [];
  if (badCells.length) warnings.push('Η αντιστοίχιση κελιών της ΗΚΑΙ έχει μη έγκυρες τιμές (' + badCells.join(', ') + '): χρησιμοποιήθηκαν αυτές που βρέθηκαν μόνες τους. Διόρθωσέ τες στα Αρχεία Excel › Template.');
  const hk = hkaiCounts(s, d);
  // δικές σου στήλες (Ρυθμίσεις › Μονάδα και έντυπα): νέα στήλη στο τέλος της ομάδας, πριν από το σύνολό της (πριν από τις γραμμές, για να τις πάρουν και οι νέες γραμμές)
  const ownCols = addHkCols(fr, m, hkColsOf(s.settings.lists), s, warnings, wb);
  const R = hkRowsOf(s.settings.lists); const ALL = [...R.off, ...R.nco];
  const prov = hkOn(s.settings, 'prov') ? s.settings.hkai?.prov || {} : {};
  addHkRows(wb, fr, m, R, warnings, k => hk.rank[k]?.n > 0 || prov[k] > 0);
  hkRowLabels(fr, m, ALL, s);
  hkHead(fr, m, s);
  if (m.title) fr.set(m.title, 'ΗΜΕΡΗΣΙΑΣ ΑΝΑΦΟΡΑΣ ' + s.settings.unitName + ' ΤΗΣ ' + hkDate(d));
  // ημερομηνία σε δικό της κελί (μορφή ημερομηνίας) δεξιά από τον τίτλο, όπως στην ΗΚΑΛ άλλων μονάδων: η παλιά μέρα δεν μένει
  if (m.title) {
    const tr = Number(/\d+$/.exec(m.title)![0]); const tc = colNum(m.title.replace(/\d+$/, ''));
    const at = ((await wb.values(frName, 120, 40))[tr - 1] || []).findIndex((v, i) => i + 1 > tc && v instanceof Date);
    if (at >= 0 && colName(at + 1) + tr !== m.date) fr.set(colName(at + 1) + tr, toSerial(d, wb.date1904));
  }
  else warnings.push('Το template δεν έχει τίτλο «ΗΜΕΡΗΣΙΑΣ ΑΝΑΦΟΡΑΣ…»: η ημερομηνία δεν γράφτηκε');
  if (m.date) fr.set(m.date, place + ', ' + hkDate(d));
  const rowsOf: [string, number][] = ALL.map(r => [r, m.rows[r]] as [string, number]).filter(([, r]) => r > 0);
  // Προέλεγχος template (έρευνα §3.6): τα αθροίσματα πρέπει να είναι τύποι, όχι γραμμένοι αριθμοί
  const lost = rowsOf.flatMap(([, r]) => [m.cols.sum, m.cols.sumK, m.cols.sumA, m.cols.avail].filter(Boolean).map(c => c + r)).filter(ref => !fr.hasFormula(ref));
  if (lost.length) throw new TemplateError('Το template της ' + reportOf(s.settings) + ' έχει χάσει τύπους στα κελιά ' + lost.slice(0, 6).join(', ') + (lost.length > 6 ? ' κ.ά.' : '') + '. Τα αθροίσματα δεν θα ήταν σωστά. Βάλε ξανά τους τύπους ή σβήσε το δικό σου hkai.xlsx από τον φάκελο templates (ή διάλεξε άλλο template στα Αρχεία Excel).');
  // στήλες που δεν έχει το έντυπο: ό,τι θα έμπαινε εκεί δεν γράφεται, και το λέει
  const miss = new Map<string, number>();
  for (const [rank, r] of rowsOf) {
    const x = hk.rank[rank];
    if (prov[rank] > 0) { if (m.cols.prov) fr.set(m.cols.prov + r, prov[rank]); else miss.set('prov', (miss.get('prov') || 0) + prov[rank]); }
    if (m.cols.placed) fr.set(m.cols.placed + r, x.n - x.attached);
    if (m.cols.attached) fr.set(m.cols.attached + r, x.attached);
    for (const k of [...HK_KEYS, ...ownCols.placed]) { if (m.cols[k]) fr.set(m.cols[k] + r, x.c[k] || null); else if (x.c[k]) miss.set(k, (miss.get(k) || 0) + x.c[k]); }
    for (const k of ownCols.lost) if (x.c[k]) ownCols.n[k] = (ownCols.n[k] || 0) + x.c[k];
    if (m.cols.ab && !fr.hasFormula(m.cols.ab + r)) fr.set(m.cols.ab + r, x.c.ab || null);
  }
  for (const o of ownCols.lost) if (ownCols.n[o]) warnings.push('Η στήλη «' + hkColsOf(s.settings.lists).find(x => x.key === o)!.name + '» δεν μπήκε στο έντυπο: ' + ownCols.n[o] + ' δεν γράφτηκαν στην ' + reportOf(s.settings));
  for (const [k, n] of miss) warnings.push('Το template δεν έχει στήλη «' + (HK_COLS.find(x => x[0] === k)?.[1] || 'Προβλέπονται') + '»: ' + n + ' δεν γράφτηκαν');
  // «Προβλέπονται» στις γραμμές των συνόλων: το έντυπο δεν έχει τύπο εκεί, οπότε γράφεται το άθροισμα
  if (m.cols.prov && Object.values(prov).some(n => n > 0)) {
    const pc = m.cols.prov; const sumOf = (list: string[]) => list.reduce((a, r) => a + (prov[r] || 0), 0);
    const vals = await wb.values(fr.name, 200, 8);
    const last = (list: string[]) => Math.max(...list.map(r => m.rows[r] || 0));
    const tot = (r: number, n: number) => { if (r > 0 && (vals[r - 1] || []).slice(0, 4).some(v => /ΣΥΝΟΛΟ/.test(norm(v ?? ''))) && !fr.hasFormula(pc + r)) fr.set(pc + r, n || null); };
    tot(last(R.off) + 1, sumOf(R.off)); tot(last(R.nco) + 1, sumOf(R.nco)); tot(last(R.nco) + 2, sumOf(ALL));
  }
  // Πίσω όψη: κάθε κείμενο στη θέση της ετικέτας του
  const B = mapHkBack(await wb.values(bk.name, 400, 40), bk.merges(), place);
  // η στήλη ΕΙΣΗΓΗΣΗ / ΑΠΟΦΑΣΗ / ΕΛΑΒΑ ΓΝΩΣΗ δεν γράφεται ποτέ (το κελί δεξιά από την ετικέτα μπορεί να είναι αυτή)
  const taken = (ref: string) => isDecision(bk.get(ref) || '');
  const put = (ref: string | undefined, v: string | number | null, what: string) => { if (ref && taken(ref)) { if (v != null && v !== '') warnings.push('Το κελί ' + ref + ' του «' + what + '» είναι στήλη απόφασης: δεν γράφτηκε'); } else if (ref) bk.set(ref, v); else if (v != null && v !== '') warnings.push('Το template δεν έχει «' + what + '»: δεν γράφτηκε'); };
  const tx = s.hkaiManual?.[d]?.text || {};
  // 6. ΛΟΙΠΑ: οι γραμμές Άγνοιας / Λιποταξίας / Αδικαιολόγητης απουσίας (αριθμημένες) και μετά το ελεύθερο κείμενο· χωρίς τέτοια κατάσταση μένει όπως πριν
  const adik = hkaiAdikLines(s, d);
  if (adik.length) {
    const ls = tx.loi?.trim() ? [...adik, [{ t: tx.loi.trim() }]] : adik;
    if (B.loi && taken(B.loi)) warnings.push('Το κελί ' + B.loi + ' του «6. ΛΟΙΠΑ» είναι στήλη απόφασης: ' + ls.length + ' δεν γράφτηκαν'); else if (B.loi) await wb.setRich(bk, B.loi, ls); else warnings.push('Το template δεν έχει «6. ΛΟΙΠΑ»: ' + ls.length + ' δεν γράφτηκαν');
  } else if (tx.loi) put(B.loi, tx.loi, '6. ΛΟΙΠΑ');
  const off = hkOffText(s, d); if (off) put(B.off, off, 'Αξιωματικοί:');
  // φρουρές της ημέρας, αποφάσεις Διοικητή, όργανα υπηρεσίας
  const g = s.guards[d] || {};
  let night = 0, day24 = 0;
  for (const k in g) { const p = postBy(s, k); if (!p) continue; if (p.kind === 'th' || p.kind === 'sk' || p.kind === 'op') night++; else day24++; }
  if (hkOn(s.settings, 'grd')) { put(B.night, night || null, 'Νυκτοφρουρές'); put(B.day24, day24 || null, '24ώρες'); }
  // Κατάσταση οχημάτων (μία γραμμή στο έντυπο) και ατυχήματα, όταν η Ίλη τα χρησιμοποιεί
  const v = hkaiVeh(s, d);   // με κλειστή την «Από το μητρώο οχημάτων» (προεπιλογή): ό,τι έγραψες με το χέρι
  if (hkOn(s.settings, 'veh') && v) {
    if (v.type) put(B.vType, v.type, 'Είδη οχημάτων');
    for (const [ref, x, w] of [[B.vProv, v.prov, 'Προβλέπονται'], [B.vKin, v.kin, 'Σε κίνηση'], [B.vMaint, v.maint, 'Για συντήρηση'], [B.vDmg, v.dmg, 'Λόγω βλάβης']] as const) put(ref, x ?? null, w + ' (οχήματα)');
  }
  if (hkOn(s.settings, 'acc')) for (const [k, ref, w] of [['accT', B.accT, 'Ολικές'], ['accP', B.accP, 'Μερικές'], ['accM', B.accM, 'Σε άνδρες']] as const) if (tx[k]?.trim()) put(ref, tx[k].trim(), w + ' (ατυχήματα)');
  // 1. ΕΓΓΡΑΦΕΣ, 2. ΔΙΑΓΡΑΦΕΣ, 3. ΑΔΕΙΕΣ, 4. ΠΟΙΝΕΣ και 5. ΑΙΤΗΣΕΙΣ: αριθμημένες («1.»), μία ανά γραμμή, με υπογραμμισμένη τη διάρκεια της ποινής
  const lines: [string | undefined, ReturnType<typeof hkaiEgrLines>, string][] = [[B.egr, hkaiEgrLines(s, d), '1. ΕΓΓΡΑΦΕΣ'], [B.dia, hkaiDiaLines(s, d), '2. ΔΙΑΓΡΑΦΕΣ'], [B.leaves, hkaiLeaveLines(s, d), '3. ΑΔΕΙΕΣ'], [B.puns, hkaiPunLines(s, d), '4. ΠΟΙΝΕΣ'], [B.reqs, hkaiReqLines(s, d), '5. ΑΙΤΗΣΕΙΣ']];
  for (const [ref, ls, w] of lines) if (ls.length) { if (ref && taken(ref)) warnings.push('Το κελί ' + ref + ' του «' + w + ':» έχει ήδη κείμενο: ' + ls.length + ' δεν γράφτηκαν'); else if (ref) await wb.setRich(bk, ref, ls); else warnings.push('Το template δεν έχει «' + w + ':»: ' + ls.length + ' δεν γράφτηκαν'); }
  const og = hkOrgans(s, d); const ly = og.ly && pm.get(og.ly), dy = og.dy && pm.get(og.dy);
  if (ly) put(B.ly, 'Λ/Υ: ' + who(ly), 'Υπαξιωματικοί:');
  if (dy) put(B.dy, 'Δ/Υ: ' + who(dy), 'Υπαξιωματικοί:');
  if (B.date && (bk !== fr || B.date !== m.date)) bk.set(B.date, place + ', ' + hkDate(d));
  const t = /^([A-Z]+)(\d+)$/.exec(m.title); const hr = t && Number(t[2]) >= 3 ? [t[1] + (Number(t[2]) - 3), t[1] + (Number(t[2]) - 2)] : [];
  // επικεφαλίδα που σχεδίασες: στη θέση των 2 γραμμών της ΗΚΑΙ και του τόπου/ημερομηνίας της μπροστινής όψης (το «Όπως σήμερα» είναι ο σημερινός κώδικας)
  const dh = await designHead(wb, fr, s, 'hkai', opts.headId, hr, m.date ? [m.date] : [], d);
  const front: SheetPart = { ws: fr, key: 'front', designed: !!dh, more: dh ? headBlocks(wb, fr, dh) : [blockOf(fr, 'head', hr), blockOf(fr, 'date', m.date ? [m.date] : [])] };
  // πίσω όψη: η ίδια επικεφαλίδα στην κορυφή της (γραμμές πάνω από το περιεχόμενο), μόνο όταν η ΗΚΑΙ έχει επικεφαλίδα που σχεδίασες
  const bdh = dh && fr !== bk ? await designHead(wb, bk, s, 'hkai', opts.headId, [], B.date ? [B.date] : [], d) : null;
  const back: SheetPart = { ws: bk, key: 'back', designed: !!bdh, more: bdh ? headBlocks(wb, bk, bdh) : [blockOf(bk, 'date', B.date ? [B.date] : [])] };
  const layout = await signSheets(wb, fr === bk ? [front] : [front, back], s, 'hkai', opts.sigs, warnings);
  return { name: fileNameOf(s.settings, 'hkai', d), data: await wb.save({ lowerOrd: true }), warnings, layout, sheet: frName };
}

// Οι δικές σου στήλες της ΗΚΑΙ (UserLists.hkCols): μία νέα στήλη για καθεμία, στο τέλος της ομάδας της, ακριβώς πριν από το σύνολό της
// (Σύνολο κωλυομένων / Σύνολο απόντων). Επικεφαλίδα = το όνομα με κεφαλαία, με τη μορφή και το πλάτος της διπλανής στήλης (η συγχώνευση της
// επικεφαλίδας μεγαλώνει), οι τύποι των συνόλων (και του «Σύνολο», «Διαθέσιμοι») τη μετράνε, οι γραμμές των συνόλων παίρνουν τον τύπο της διπλανής
// στήλης, και ό,τι είναι δεξιά (στήλες, τίτλος, ημερομηνία, περιοχή εκτύπωσης) μετακινείται. m.cols παίρνει το γράμμα της νέας στήλης (κλειδί u1…).
// placed: οι στήλες που μπήκαν· lost: όσες δεν χώρεσαν (το template δεν έχει σύνολο ομάδας) και ο λόγος γράφεται στις προειδοποιήσεις
function addHkCols(fr: Sheet, m: HkaiMap, cols: HkColDef[], s: AppState, warnings: string[], wb: Workbook): { placed: string[]; lost: string[]; n: Record<string, number> } {
  const out = { placed: [] as string[], lost: [] as string[], n: {} as Record<string, number> };
  if (!cols.length) return out;
  const lists = s.settings.lists; const ranks = Object.values(m.rows).filter(r => r > 0); const firstRank = ranks.length ? Math.min(...ranks) : 1;
  const group = (g: 'kol' | 'abs') => (g === 'kol' ? kolKeysOf(lists) : absKeysOf(lists));
  for (const o of cols) {
    const label = o.grp === 'kol' ? 'Σύνολο κωλυομένων' : 'Σύνολο απόντων';
    const totL = o.grp === 'kol' ? m.cols.sumK : m.cols.sumA;
    const bad = (why: string) => { warnings.push('Η δική σου στήλη «' + o.name + '» δεν μπήκε στην ' + reportOf(s.settings) + ': ' + why); out.lost.push(o.key); };
    if (!totL) { bad('το template δεν έχει «' + label + '»'); continue; }
    const at = colNum(totL), prev = at - 1;
    // η προηγούμενη στήλη πρέπει να είναι της ίδιας ομάδας (αλλιώς το σύνολο δεν είναι αυτό που φαίνεται)
    if (prev < 1 || !group(o.grp).some(k => m.cols[k] && colNum(m.cols[k]) === prev)) { bad('δεν βρέθηκε η τελευταία στήλη της ομάδας πριν από το «' + label + '»'); continue; }
    // επικεφαλίδα: οι κάθετες συγχωνεύσεις των στηλών της ομάδας πάνω από τον πρώτο βαθμό· «πρότυπο» η πιο κοντινή με την πιο ψηλή αρχή
    const mg = fr.merges().filter(x => x.c1 === x.c2 && x.r2 < firstRank && x.r2 - x.r1 >= 2 && group(o.grp).some(k => m.cols[k] && colNum(m.cols[k]) === x.c1));
    const top = mg.length ? Math.min(...mg.map(x => x.r1)) : 0;
    const ref = top ? [...mg].filter(x => x.r1 === top && x.c1 <= prev).sort((a, b) => b.c1 - a.c1)[0] : undefined;
    if (!fr.insertCols(prev, 1, prev, wb)) { bad('το φύλλο έχει πίνακα του Excel'); continue; }
    const N = colName(at), P = colName(prev);
    for (const k of Object.keys(m.cols)) if (m.cols[k] && colNum(m.cols[k]) >= at) m.cols[k] = colName(colNum(m.cols[k]) + 1);
    const mv = (ref: string) => ref.replace(/^([A-Z]+)(\d+)$/, (x, c: string, r: string) => (colNum(c) >= at ? colName(colNum(c) + 1) + r : x));
    if (m.title) m.title = mv(m.title); if (m.date) m.date = mv(m.date);
    m.cols[o.key] = N;
    fr.growCols(at + 1, prev, at);   // Σύνολο κωλυομένων/απόντων: SUM(F17:M17) → SUM(F17:N17)
    // οι γραμμές με τύπο στη διπλανή στήλη (ΣΥΝΟΛΟ ΑΞΚΩΝ/ΟΠΛΙΤΩΝ, ΓΕΝΙΚΟ ΣΥΝΟΛΟ) παίρνουν τον ίδιο τύπο για τη νέα
    const re = new RegExp('(?<![A-Za-z])(\\$?)' + P + '(?=\\$?\\d)', 'g');
    for (const c of [...fr.cells()].filter(x => x.c === prev && x.inner.includes('<f'))) { const f = fr.formula(P + c.r); if (f) fr.setFormula(N + c.r, unesc(f).replace(re, '$1' + N)); }
    // επικεφαλίδα: συγχώνευση και μορφή από το πρότυπο, ομάδα (ΚΩΛΥΟΜΕΝΟΙ) μεγαλώνει, όνομα με κεφαλαία
    if (top && ref) {
      for (const x of fr.merges()) if (x.c1 === x.c2 && x.c1 === at && x.r1 !== top) fr.removeMerge(x);   // η συγχώνευση της διπλανής (π.χ. κάτω από «ΑΠΕΣΠΑΣΜΕΝΟΙ») δεν ταιριάζει
      if (!fr.merges().some(x => x.c1 === at && x.c2 === at && x.r1 === ref.r1)) fr.addMerge(N + ref.r1 + ':' + N + ref.r2);
      for (let r = ref.r1; r <= ref.r2; r++) { const st = fr.style(colName(ref.c1) + r); if (st != null) fr.setStyle(N + r, st); }
      for (const x of fr.merges()) if (x.r1 === x.r2 && x.r1 < top && x.c2 === prev && x.c1 < prev) { fr.removeMerge(x); fr.addMerge(colName(x.c1) + x.r1 + ':' + N + x.r1); }   // ΚΩΛΥΟΜΕΝΟΙ: F6:M6 → F6:N6
      fr.set(N + top, o.name);
    } else {
      // χωρίς συγχωνευμένη επικεφαλίδα: το όνομα μπαίνει εκεί που έχει κείμενο η διπλανή στήλη
      let r = 1; for (; r < firstRank; r++) if ((fr.get(P + r) || '').trim()) break;
      fr.set(N + (r < firstRank ? r : firstRank - 1), o.name);
    }
    out.placed.push(o.key);
  }
  return out;
}

// Οι δικές σου γραμμές (βαθμοί) που δεν έχει το έντυπο: νέα γραμμή κάτω από αυτήν που διάλεξες, με τη μορφή και τους
// τύπους της από πάνω (Σύνολο, κωλυόμενοι, απόντες, διαθέσιμοι), μέσα στο σύνολο της ομάδας. Ό,τι είναι από κάτω
// (σύνολα, υπογραφές, ημερομηνία) κατεβαίνει μία γραμμή, και οι αριθμημένες λίστες στο πλάι συνεχίζουν σωστά.
// need: η γραμμή έχει κάτι να γράψει (βασική γραμμή που λείπει από το έντυπο μπαίνει μόνο τότε· οι δικές σου πάντα)
function addHkRows(wb: Workbook, fr: Sheet, m: HkaiMap, R: HkRows, warnings: string[], need: (k: string) => boolean = () => true) {
  for (const group of [R.off, R.nco]) group.forEach((key, i) => {
    if (m.rows[key] > 0) return;
    if (!R.own.has(key) && !need(key)) return;
    // κάτω από την προηγούμενη της ομάδας· αν λείπουν όλες από πάνω (π.χ. Αρχιλοχίες), πάνω από την επόμενη: η νέα γραμμή
    // μπαίνει κάτω από αυτήν, με τους τύπους της, και οι δύο αλλάζουν θέση (τα ονόματα γράφονται από το hkRowLabels)
    const prev = group.slice(0, i).reverse().find(k => m.rows[k] > 0);
    const next = prev ? undefined : group.slice(i + 1).find(k => m.rows[k] > 0);
    if (!prev && !next) { warnings.push('Η γραμμή «' + key + '» δεν μπήκε στο έντυπο: δεν βρέθηκε άλλη γραμμή της ομάδας της'); return; }
    const rowsNow = group.map(k => m.rows[k]).filter(r => r > 0);
    const after = m.rows[(prev || next)!], first = Math.min(...rowsNow), last = Math.max(...rowsNow), r = after + 1;
    fr.insertRows(after, 1, after, wb);
    for (const k in m.rows) if (m.rows[k] > after) m.rows[k]++;
    const down = (ref: string) => ref.replace(/(\d+)$/, (_x, n: string) => String(Number(n) > after ? Number(n) + 1 : Number(n)));
    if (m.title) m.title = down(m.title); if (m.date) m.date = down(m.date);
    if (next) { m.rows[key] = after; m.rows[next] = r; } else m.rows[key] = r;
    // στο τέλος της ομάδας: τα σύνολα (SUM ως την τελευταία) φτάνουν και στη νέα, και η παχιά γραμμή από κάτω πάει σε αυτήν
    if (after === last) {
      fr.growFormulas(fr.name, first, last, r);
      if (after - 1 >= first) for (const c of [...fr.cells()].filter(x => x.r === after)) { const st = fr.style(colName(c.c) + (after - 1)); if (st != null) fr.setStyle(colName(c.c) + after, st); }
    }
    // οι τύποι της γραμμής από πάνω (σχετικές αναφορές στη γραμμή της), για τη νέα γραμμή
    for (const c of [...fr.cells()].filter(x => x.r === after)) {
      const f = fr.formula(colName(c.c) + after); if (!f) continue;
      fr.setFormula(colName(c.c) + r, unesc(f).replace(new RegExp('(?<![$\\d])([A-Z]{1,3})' + after + '(?!\\d)', 'g'), '$1' + r));
    }
    // αριθμημένες λίστες στο πλάι (π.χ. ΜΕΤΑΒΟΛΕΣ: ΕΓΓΡΑΦΗΚΑΝ 1, 2, 3…): η νέα γραμμή παίρνει τον επόμενο αριθμό
    for (const c of [...fr.cells()].filter(x => x.r === after)) {
      const L = colName(c.c), num = (row: number) => { const v = (fr.get(L + row) || '').trim(); return /^\d+$/.test(v) && !fr.formula(L + row) ? Number(v) : null; };
      const k = num(after); if (k == null) continue;
      let n = k + 1; fr.set(L + r, String(n));
      for (let x = r + 1; num(x) === n; x++) fr.set(L + x, String(++n));
    }
  });
}

// Τα ονόματα των γραμμών: στον λόχο οι αξιωματικοί (Ταγματάρχες, Λοχαγοί…) και οι δικές σου. Αν αλλάζει έστω μία,
// γράφονται όλες (με κεφαλαία, όπως ό,τι γράφει η εφαρμογή), για να είναι ίδιες στη στήλη· αλλιώς το έντυπο μένει ως έχει.
function hkRowLabels(fr: Sheet, m: HkaiMap, rows: string[], s: AppState) {
  const at = (r: number) => ['A', 'B', 'C', 'D'].find(c => { const v = (fr.get(c + r) || '').trim(); return v && !/^[\d.,]+$/.test(v) && !fr.formula(c + r); });
  const todo = rows.filter(k => m.rows[k] > 0).map(k => ({ r: m.rows[k], col: at(m.rows[k]) || at(m.rows[k] - 1) || 'A', label: hkRowLabel(k, s.settings) }));
  if (todo.every(x => itemKey(fr.get(x.col + x.r) || '') === itemKey(x.label))) return;
  for (const x of todo) fr.set(x.col + x.r, x.label);
}

// Η κεφαλίδα της ΗΚΑΙ (Michael, 18/10): οι 2 γραμμές πάνω από το «ΚΑΤΑΣΤΑΣΗ», στη στήλη του τίτλου. Μόνο αν τη γράψεις
// στις Ρυθμίσεις ή στην ΗΚΑΙ· αλλιώς μένει του εντύπου. Στον λόχο με τις λέξεις του λόχου, όπως όλο το έντυπο.
function hkHead(fr: Sheet, m: HkaiMap, s: AppState) {
  const head = (s.settings.hkai?.head || []).map(x => (x || '').trim());
  const t = /^([A-Z]+)(\d+)$/.exec(m.title); if (!t || !head.some(Boolean) || Number(t[2]) < 3) return;
  head.slice(0, 2).forEach((x, i) => { if (x) fr.set(t[1] + (Number(t[2]) - 3 + i), formText(s.settings, x)); });
}

// ------------------------------------------------------------------ Εξοδούχοι / Παραμένοντες (δείγμα 10)
export { outsAndStay, outsNote };   // outsNote: στο shared/outsStay.ts (το θέλει και ο χάρτης προτύπου, cellMapLists.ts)
// Πού είναι κάθε λίστα: φύλλο (αυτό που διάλεξες, αλλιώς με το όνομα ή τον τίτλο της), και το κομμάτι του αν το φύλλο
// έχει και τις δύο. Χωρίς φύλλο παραμενόντων: αντίγραφο του φύλλου των εξοδούχων.
interface OutsLoc { sheet: string; from: number; to: number; rename?: boolean }
async function outsPlaces(wb: Workbook, want: { outs?: string; stay?: string }, place: string, stayName = 'ΠΑΡΑΜΕΝΟΝΤΕΣ'): Promise<[OutsLoc, OutsLoc]> {
  const names = wb.sheetNames(); const info = new Map<string, { vals: XlValue[][]; cs: ReturnType<typeof textCells>; list: boolean }>();
  for (const n of names) { const vals = await wb.values(n, 200, 40); const ws = await wb.sheet(n); info.set(n, { vals, cs: textCells(vals), list: !!mapOuts(vals, ws.merges(), place) }); }
  const titled = (re: RegExp) => names.find(n => re.test(tnorm(n))) || names.find(n => info.get(n)!.cs.some(x => re.test(x.t) && x.r < 40));
  const outs = (want.outs && wb.hasSheet(want.outs) ? want.outs : null) || titled(/^ΕΞΟΔΟΥΧ/) || names.find(n => info.get(n)!.list) || names[0];
  let stay = (want.stay && wb.hasSheet(want.stay) ? want.stay : null) || names.find(n => /^ΠΑΡΑΜΕΝ/.test(tnorm(n))) || names.find(n => n !== outs && info.get(n)!.cs.some(x => /^ΠΑΡΑΜΕΝΟΝΤΕΣ/.test(x.t)));
  const end = 2000;
  if (!stay && info.get(outs)!.cs.some(x => /^ΠΑΡΑΜΕΝΟΝΤΕΣ/.test(x.t))) stay = outs;
  if (!stay) stay = names.find(n => n !== outs && info.get(n)!.list && !/^ΕΞΟΔΟΥΧ/.test(tnorm(n)));
  if (!stay) { stay = sheetSafe(stayName); let i = 2; while (wb.hasSheet(stay)) stay = sheetSafe(stayName + ' ' + i++); await wb.cloneSheet(outs, stay); return [{ sheet: outs, from: 1, to: end }, { sheet: stay, from: 1, to: end, rename: true }]; }
  if (stay !== outs) return [{ sheet: outs, from: 1, to: end }, { sheet: stay, from: 1, to: end }];
  // και οι δύο λίστες στο ίδιο φύλλο: χωρίζονται στον τίτλο της δεύτερης
  const cs = info.get(outs)!.cs; const t1 = cs.find(x => /^ΕΞΟΔΟΥΧ/.test(x.t))?.r ?? 1, t2 = cs.find(x => /^ΠΑΡΑΜΕΝΟΝΤΕΣ/.test(x.t))!.r;
  return t1 < t2 ? [{ sheet: outs, from: 1, to: t2 - 1 }, { sheet: outs, from: t2, to: end }] : [{ sheet: outs, from: t1, to: end }, { sheet: outs, from: 1, to: t1 - 1 }];
}
// sheets: φύλλα εξοδούχων και παραμενόντων στο template (Αρχεία Excel)· κάθε στήλη από την επικεφαλίδα της (tplmap.ts)
// cellMap: ο χάρτης προτύπου που διάλεξε το main για αυτό το αρχείο (cellFill.ts fillByMap use). Αρχείο άλλης μονάδας με χάρτη (βήμα 5β) γεμίζει μόνο στα κελιά του χάρτη.
// Αρχείο όπου η εφαρμογή δεν βρίσκει καμία λίστα (ούτε χάρτη, ούτε «Αντιστοίχιση…») σταματά με UnknownFormError και δεν γράφει τίποτα, όπως οι Υπηρεσίες και η ΗΚΑΙ (Michael, 4/12).
export async function fillOuts(tpl: Buffer, s: AppState, d: ISODate, sheets: { outs?: string; stay?: string } = {}, sigs?: Sig[] | null, headId?: string | null, cellMap?: CellMap | null): Promise<ExportResult> {
  const cm = await fillByMap(tpl, s, d, 'outs', undefined, cellMap);   // οι λίστες του χάρτη βάζουν μόνες τους τους «Αυτόματους εξοδούχους» (cellMapLists.ts listRows)
  if (cm && 'stop' in cm) throw new TemplateError(cm.stop);
  if (cm) return { name: fileNameOf(s.settings, 'outs', d), ...cm };
  s = withAutoOuts(s, d);   // Αυτόματοι εξοδούχοι (shared/autoOut.ts): μόνο αυτό το έντυπο, με το setting ανοιχτό (αλλιώς η ίδια κατάσταση)
  // εξοδούχοι/αδειούχοι της μονάδας δίπλα δίπλα (Αντιστοίχιση… στο έντυπο Εξοδούχοι)
  if (s.settings.tplProfiles?.length) {
    const ad = await listsFill(tpl, s, d, { kind: 'outs', sigs });
    if (ad) return { name: fileNameOf(s.settings, 'outs', d), data: ad.data, warnings: ad.warnings, sheet: ad.sheet };
  }
  const wb = await Workbook.open(tpl); wb.widen = true; await unitWords(wb, s); const warnings: string[] = [];
  if (isOutsAll(s.settings)) return fillOutsAll(wb, s, d, sheets, sigs, warnings, headId);
  const marks: { ws: Sheet; key: string; refs: { head: string[]; date: string[] }; titles: number[] }[] = [];   // titles: οι γραμμές των τίτλων των λιστών του φύλλου
  const { outs, stay } = outsAndStay(s, d);
  const locs = await outsPlaces(wb, sheets, s.settings.place);
  const lists: { title: string; list: { p: Person; note: string }[]; at: OutsLoc; key: string }[] = [
    { title: 'ΕΞΟΔΟΥΧΟΙ', list: outs.map(x => ({ p: x.p, note: outsNote(s, d, x.p.id, x.st) })), at: locs[0], key: 'outs' },
    { title: 'ΠΑΡΑΜΕΝΟΝΤΕΣ', list: stay, at: locs[1], key: 'stay' }
  ];
  let found = 0;   // λίστες του αρχείου που βρέθηκαν
  // από κάτω προς τα πάνω: οι γραμμές που μπαίνουν σε μια λίστα δεν μετακινούν όσα δεν έχουν γραφτεί ακόμα
  for (const { title, list, at: loc, key } of [...lists].sort((a, b) => (a.at.sheet === b.at.sheet ? b.at.from - a.at.from : 0))) {
    const ws = await wb.sheet(loc.sheet); const vals = await wb.values(loc.sheet, 2000, 40);
    const m = mapOuts(vals, ws.merges(), s.settings.place, loc.from, loc.to);
    if (!m) { warnings.push('Στο φύλλο «' + loc.sheet + '» δεν βρέθηκαν οι επικεφαλίδες της λίστας (ΒΑΘΜΟΣ, ΕΠΩΝΥΜΟ, ΟΝΟΜΑ…): οι ' + title + ' δεν γράφτηκαν'); continue; }
    found++;
    const raw = (c: { r: number; c: number }) => String(vals[c.r - 1]?.[c.c - 1] ?? '');
    const head = headCells(m.head, m.title?.r ?? m.hr, (r, c) => vals[r - 1]?.[c - 1] != null);
    s.settings.unit.forEach((u, i) => { const h = head[i]; if (h && (i < m.head.length || u)) ws.set(refOf(h.c, h.r), u); });
    if (m.title) { const t = loc.rename ? raw(m.title).replace(/ΕΞΟΔΟΥΧΟΙ/i, title) : raw(m.title); ws.set(refOf(m.title.c, m.title.r), withDate(t, titleDate(d, false), 'ΤΗΣ')); }
    // έτοιμες γραμμές του πίνακα: όσες έχουν τη μορφή της πρώτης, ως πριν τον τόπο/ημερομηνία (μία κενή γραμμή πριν μένει)
    const cols = Object.values(m.cols); const c0 = Math.min(...cols); const s0 = ws.style(refOf(c0, m.first));
    const stop = m.place ? m.place.r - 1 : loc.to;
    let ready = 1;
    while (m.first + ready < stop && ws.style(refOf(c0, m.first + ready)) === s0 && s0 != null && !cols.some(c => { const x = ws.raw(refOf(c, m.first + ready)); return x && x.inner && !x.inner.includes('<f'); })) ready++;
    const n = list.length;
    if (n > ready) {
      ws.insertRows(m.first + ready - 1, n - ready, m.first + ready - 1, wb);
      // ό,τι σημειώθηκε πιο κάτω στο ίδιο φύλλο (κεφαλίδα, ημερομηνία της λίστας από κάτω) κατεβαίνει μαζί
      const mv = (x: string) => x.replace(/(\d+)$/, (_q, rr: string) => String(+rr > m.first + ready - 1 ? +rr + n - ready : +rr));
      for (const k of marks) if (k.ws === ws) { k.refs.head = k.refs.head.map(mv); k.refs.date = k.refs.date.map(mv); k.titles = k.titles.map(t => (t > m.first + ready - 1 ? t + n - ready : t)); }
      // η αρίθμηση =ROW()-k της λίστας από κάτω (στο ίδιο φύλλο) μένει 1, 2, 3… αφού κατέβηκε
      if (loc.to < 2000) for (const x of [...ws.cells()].filter(y => y.r > loc.to + n - ready)) {
        const ref = refOf(x.c, x.r); const f = /^ROW\(\)\s*-\s*(\d+)$/.exec(unesc(ws.formula(ref) || '')); if (f) ws.setFormula(ref, 'ROW()-' + (+f[1] + n - ready));
      }
      if (m.cols.aa != null) ws.chainAa(m.cols.aa, m.first + ready - 1, n - ready);
    }
    const C = m.cols;
    list.forEach(({ p, note }, i) => {
      const r = m.first + i; const set = (k: string, v: string | number | null | undefined) => { const c = C[k]; if (c != null && !ws.hasFormula(refOf(c, r))) ws.set(refOf(c, r), v ?? ''); };
      set('aa', i + 1); set('rank', rankTxt(p)); set('spec', p.spec); set('last', p.last); set('first', p.first + (C.father != null ? '' : fatherTxt(p)));
      set('father', p.father); set('name', fullName(p)); set('who', who(p)); set('room', p.room ?? ''); set('phone', p.phone); set('asm', p.asm); set('si', p.si); set('note', note);
    });
    const extra = Math.max(0, n - ready);
    const dateRef = m.place ? refOf(m.place.c, m.place.r + extra) : null;
    if (dateRef) ws.set(dateRef, s.settings.place + ', ' + dmy(d).replace(/\//g, '-'));
    const headRefs = head.slice(0, Math.max(m.head.length, s.settings.unit.filter(Boolean).length)).map(h => refOf(h.c, h.r));
    const had = marks.find(x => x.ws === ws);
    const tRow = m.title?.r ?? m.hr;
    if (had) { had.refs.head.push(...headRefs); if (dateRef) had.refs.date.push(dateRef); had.key = key; if (tRow) had.titles.push(tRow); }
    else marks.push({ ws, key, refs: { head: headRefs, date: dateRef ? [dateRef] : [] }, titles: tRow ? [tRow] : [] });
  }
  // καμία λίστα σε κανένα φύλλο: το αρχείο δεν είναι το έντυπο Εξοδούχων της εφαρμογής. Η εξαγωγή σταματά και δεν γράφει τίποτα· ο χρήστης δείχνει τις λίστες στον «Χάρτη…»
  if (!found) throw new UnknownFormError('Το αρχείο δεν είναι το έντυπο Εξοδούχων της εφαρμογής: δεν βρέθηκαν οι επικεφαλίδες της λίστας (ΒΑΘΜΟΣ, ΕΠΩΝΥΜΟ, ΟΝΟΜΑ…) σε κανένα φύλλο. Η εφαρμογή δεν έγραψε τίποτα, για να μη χαλάσει το έντυπο. Αν είναι έντυπο άλλης μονάδας, πες στην εφαρμογή τι μπαίνει σε κάθε κελί: «Χάρτης…» στα Αρχεία Excel › Έντυπα. Αλλιώς πάτα «Προεπιλογή» για το έντυπο της εφαρμογής.');
  // ένα φύλλο με τις δύο λίστες: μία κεφαλίδα και μία ημερομηνία για τη μετακίνηση (της πρώτης λίστας / της τελευταίας)
  const done: SheetPart[] = [];
  for (const x of marks) {
    const dh = await designHead(wb, x.ws, s, 'outs', headId, topHead(x.refs.head), x.refs.date.slice(0, 1), d);
    // η δεύτερη λίστα του φύλλου (Παραμένοντες) παίρνει την ίδια επικεφαλίδα πάνω από τον τίτλο της· οι γραμμές που μπήκαν πάνω της κατεβάζουν τις αναφορές της
    if (dh) {
      const top = topHead(x.refs.head); const rest = x.refs.head.filter(h => !top.includes(h)); const sh = (r: string) => r.replace(/\d+$/, n => String(dh.shift(+n)));
      const t2 = x.titles.length > 1 ? Math.max(...x.titles) : 0;   // η δεύτερη λίστα του φύλλου: με δικά της κελιά κεφαλίδας τα αντικαθιστά, αλλιώς η επικεφαλίδα μπαίνει πάνω από τον τίτλο της
      if (rest.length) await designHead(wb, x.ws, s, 'outs', headId, rest.map(sh), x.refs.date.slice(1).map(sh), d);
      else if (t2 > 1) await designHead(wb, x.ws, s, 'outs', headId, [], x.refs.date.slice(1).map(sh), d, dh.shift(t2) - 1);
    }
    done.push({ ws: x.ws, key: x.key, designed: !!dh, more: dh ? headBlocks(wb, x.ws, dh) : [blockOf(x.ws, 'head', x.refs.head), blockOf(x.ws, 'date', x.refs.date.slice(0, 1))] });
  }
  const layout = await signSheets(wb, done, s, 'outs', sigs, warnings);
  return { name: fileNameOf(s.settings, 'outs', d), data: await wb.save({ lowerOrd: true }), warnings, layout, sheet: locs[0].sheet };
}


// ------------------------------------------------------------------ Εξοδούχοι «Όλη η δύναμη» (Michael, 30/10, 31/10)
// Δύο φύλλα (A4 όρθιο), κάθε άτομο της δύναμης μία φορά. Φύλλο 1 «ΕΞΟΔΟΥΧΟΙ» (Πίνακας Α, με δικές του υπογραφές): όσοι βγαίνουν σήμερα,
// σε υποομάδες Α1–Α3. Φύλλο 2 «ΔΥΝΑΜΗ»: η υπόλοιπη δύναμη, Β (είναι ήδη έξω) και Γ (μένουν μέσα), και η Δ (πότε γυρίζουν όλοι, με τη
// σελίδα και τον Α/Α τους). Οι πίνακες έχουν την επικεφαλίδα και τη μορφή γραμμής του template και μία στήλη δεξιά (ΓΥΡΝΑ· στο Γ: ΓΙΑΤΙ
// ΜΕΝΕΙ). Ποιος μπαίνει πού: dayBook (shared/outsDay.ts). Μόνο οι οπλίτες (όπως οι άλλες μορφές). Ομάδα χωρίς κανέναν δεν γράφεται.
// Η αρίθμηση Α/Α ξεκινά από 1 σε κάθε φύλλο.
const ALL_SEC = { A: 'Α. ΒΓΑΙΝΟΥΝ ΣΗΜΕΡΑ', B: 'Β. ΕΙΝΑΙ ΗΔΗ ΕΞΩ', G: 'Γ. ΜΕΝΟΥΝ ΜΕΣΑ ΑΠΟΨΕ' } as const;
const DYN = 'ΔΥΝΑΜΗ';
const gName = (g: DayGroup) => ({ A: 'Α', B: 'Β', G: 'Γ' })[g[0] as 'A' | 'B' | 'G'] + g[1];
interface AllLine { k: 'title' | 'info' | 'gap' | 'banner' | 'sub' | 'head' | 'row' | 'dhead' | 'drow'; text?: string; x?: DayRow; no?: number; why?: boolean; cols?: string[] }
// Οι γραμμές των δύο φύλλων με τη σειρά, πριν μπουν στα φύλλα. nums: σελίδα και Α/Α κάθε ατόμου
export function allLines(s: AppState, d: ISODate, book: DayRow[]): [AllLine[], AllLine[]] {
  const tm = dayTimes(s, d), tn = dayTimes(s, addDays(d, 1));
  const secOf = (k: 'A' | 'B' | 'G') => book.filter(x => x.g[0] === k);
  const nums = new Map<number, { pg: number; no: number }>();
  for (const pg of [1, 2]) { let n = 0; for (const [g, k] of DAY_GROUPS) if ((k === 'A') === (pg === 1)) for (const x of book.filter(b => b.g === g)) nums.set(x.p.id, { pg, no: ++n }); }
  const day = ' ΤΗΣ ' + DOW_GEN[weekday(d)] + ' ' + dmy(d).replace(/\//g, '-');
  const summary = (L: AllLine[], k: 'A' | 'B' | 'G') => {
    const rs = secOf(k); if (!rs.length) return;
    L.push({ k: 'info', text: ALL_SEC[k] + ' ' + rs.length + ': ' + DAY_GROUPS.filter(g => g[1] === k && rs.some(x => x.g === g[0])).map(g => g[2] + ' ' + rs.filter(x => x.g === g[0]).length).join(', ') });
  };
  // ενότητες: μία κενή γραμμή πριν από κάθε ενότητα και ομάδα (όχι πριν την πρώτη επικεφαλίδα του template, που είναι δεμένη με τον πίνακα του Excel)
  const sections = (L: AllLine[], keys: ('A' | 'B' | 'G')[], banner: boolean, none: string) => {
    const gap = () => { const z = L[L.length - 1].k; if (z === 'row' || z === 'info') L.push({ k: 'gap' }); };
    for (const k of keys) {
      const rs = secOf(k); if (!rs.length) continue;
      if (banner) { gap(); L.push({ k: 'banner', text: ALL_SEC[k] + ' (' + rs.length + ')' }); }
      for (const [g, , title] of DAY_GROUPS.filter(x => x[1] === k)) {
        const gs = rs.filter(x => x.g === g); if (!gs.length) continue;
        gap(); L.push({ k: 'sub', text: gName(g) + '. ' + title + ' (' + gs.length + ')' }, { k: 'head', why: k === 'G' });
        for (const x of gs) L.push({ k: 'row', x, no: nums.get(x.p.id)!.no, why: k === 'G' });
      }
    }
    if (!L.some(x => x.k === 'head')) { gap(); L.push({ k: 'sub', text: none + ' (0)' }, { k: 'head' }, { k: 'row' }); }
  };
  // φύλλο 1: οι εξοδούχοι (Πίνακας Α)
  const p1: AllLine[] = [{ k: 'title', text: 'ΕΞΟΔΟΥΧΟΙ' + day }];
  p1.push({ k: 'info', text: 'ΕΞΟΔΟΣ ' + tm.out + ' · ΕΠΙΣΤΡΟΦΗ ΕΞΟΔΟΥΧΩΝ ' + tm.backOut + ' · ΕΠΙΣΤΡΟΦΗ ΔΝ ' + tn.backDn + ' · ΑΥΡΙΟ ΕΚΠΑΙΔΕΥΣΗ ' + (tn.train ? 'ΝΑΙ' : 'ΟΧΙ') });
  summary(p1, 'A'); sections(p1, ['A'], false, 'Α. ΒΓΑΙΝΟΥΝ ΣΗΜΕΡΑ');
  // φύλλο 2: η υπόλοιπη δύναμη και η Δ
  const p2: AllLine[] = [{ k: 'title', text: DYN + day }];
  p2.push({ k: 'info', text: 'ΔΥΝΑΜΗ ' + book.length + ' = Α ' + secOf('A').length + ' (ΕΞΟΔΟΥΧΟΙ, ΣΕΛ. 1) + Β ' + secOf('B').length + ' + Γ ' + secOf('G').length });
  summary(p2, 'B'); summary(p2, 'G'); sections(p2, ['B', 'G'], true, 'Β, Γ');
  const when = whenList(book);
  if (when.length) {
    p2.push({ k: 'gap' }, { k: 'banner', text: 'Δ. ΠΟΤΕ ΓΥΡΙΖΟΥΝ (' + when.reduce((a, w) => a + w.rows.length, 0) + ')' }, { k: 'dhead' });
    // Α/Α: ανά σελίδα, μόνο οι σελίδες που έχουν άτομα («ΣΕΛ. 1: 1, 2 · ΣΕΛ. 2: 1»)
    const refs = (rows: DayRow[]) => [1, 2].map(pg => { const ns = rows.map(x => nums.get(x.p.id)!).filter(n => n.pg === pg).map(n => n.no).sort((a, b) => a - b); return ns.length ? 'ΣΕΛ. ' + pg + ': ' + ns.join(', ') : ''; }).filter(Boolean).join(' · ');
    for (const w of when) p2.push({ k: 'drow', cols: [w.when, String(w.rows.length), refs(w.rows)] });
  }
  return [p1, p2];
}

// Το φύλλο κρατά μόνο την πρώτη λίστα του (ΕΞΟΔΟΥΧΟΙ): η δεύτερη (Παραμένοντες), όταν είναι στο ίδιο φύλλο, φεύγει από τον τίτλο της ως τον τόπο (ο τόπος και οι υπογραφές μένουν)
async function dropStay(wb: Workbook, ws: Sheet, loc: OutsLoc, stay: OutsLoc, place: string) {
  const v0 = await wb.values(loc.sheet, 2000, 40); const ms = mapOuts(v0, ws.merges(), place, stay.from, stay.to);
  const a = ms ? ms.title?.r ?? ms.hr : stay.from, b = ms?.place ? ms.place.r - 1 : stay.from === 1 ? stay.to : ws.lastRow();
  for (let r = b; r >= a; r--) if (!ws.deleteRow(r, wb)) ws.dropCells(r);
  loc.from = 1; loc.to = 2000;
}

async function fillOutsAll(wb: Workbook, s: AppState, d: ISODate, want: { outs?: string; stay?: string }, sigs: Sig[] | null | undefined, warnings: string[], headId?: string | null): Promise<ExportResult> {
  const place = s.settings.place;
  const [loc, stay0] = await outsPlaces(wb, want, place, DYN);
  const name = fileNameOf(s.settings, 'outs', d);   // Ρυθμίσεις › Ονόματα αρχείων· προεπιλογή: «ΕΞΟΔΟΥΧΟΙ-ΔΥΝΑΜΗ ηη-μμ-εεεε.xlsx»
  const freeName = () => { let n = sheetSafe(DYN), i = 2; while (wb.hasSheet(n)) n = sheetSafe(DYN + ' ' + i++); return n; };
  const mapOf = async (l: OutsLoc) => { const ws = await wb.sheet(l.sheet); return mapOuts(await wb.values(l.sheet, 2000, 40), ws.merges(), place, l.from, l.to); };
  if (!(await mapOf(loc))) { warnings.push('Στο φύλλο «' + loc.sheet + '» δεν βρέθηκαν οι επικεφαλίδες της λίστας (ΒΑΘΜΟΣ, ΕΠΩΝΥΜΟ, ΟΝΟΜΑ…): η ΔΥΝΑΜΗ δεν γράφτηκε'); return { name, data: await wb.save(), warnings, sheet: loc.sheet }; }
  // το φύλλο 2: το φύλλο των Παραμενόντων του template (μετονομάζεται ΔΥΝΑΜΗ)· αν δεν διαβάζεται, ή αν οι δύο λίστες είναι στο ίδιο φύλλο,
  // αντίγραφο του φύλλου των εξοδούχων (πριν αλλάξει οτιδήποτε)
  let loc2: OutsLoc; const same = stay0.sheet === loc.sheet;
  const stayLoc = { ...stay0 };
  if (same) {
    const nm = freeName(); await wb.cloneSheet(loc.sheet, nm); loc2 = { ...loc, sheet: nm };
  } else if (!(await mapOf(stay0))) {
    await wb.dropSheet(stay0.sheet); const nm = freeName(); await wb.cloneSheet(loc.sheet, nm); loc2 = { sheet: nm, from: 1, to: 2000 };
    warnings.push('Στο φύλλο «' + stay0.sheet + '» δεν βρέθηκαν οι επικεφαλίδες της λίστας: η ΔΥΝΑΜΗ γράφεται σε αντίγραφο του φύλλου «' + loc.sheet + '»');
  } else {
    loc2 = { ...stay0 };
    if (loc2.sheet !== DYN && !wb.hasSheet(DYN)) loc2.sheet = wb.renameSheet(loc2.sheet, DYN);
  }
  if (same) { await dropStay(wb, await wb.sheet(loc.sheet), loc, stayLoc, place); await dropStay(wb, await wb.sheet(loc2.sheet), loc2, { ...stayLoc, sheet: loc2.sheet }, place); }
  const book = dayBook(s, d); const [L1, L2] = allLines(s, d, book);
  const p1 = await allSheet(wb, s, d, loc, L1), p2 = await allSheet(wb, s, d, loc2, L2);
  if (!p1) return { name, data: await wb.save({ lowerOrd: true }), warnings, sheet: loc.sheet };
  if (!p2) warnings.push('Στο φύλλο «' + loc2.sheet + '» δεν βρέθηκαν οι επικεφαλίδες της λίστας: η ΔΥΝΑΜΗ δεν γράφτηκε');
  const part = async (p: NonNullable<typeof p1>, key: string, sg?: SheetPart['sigs']): Promise<SheetPart> => {
    const dh = await designHead(wb, p.ws, s, 'outs', headId, p.headRefs, p.dateRef ? [p.dateRef] : [], d);
    return { ws: p.ws, key, sigs: sg, designed: !!dh, more: dh ? headBlocks(wb, p.ws, dh) : [blockOf(p.ws, 'head', p.headRefs), blockOf(p.ws, 'date', p.dateRef ? [p.dateRef] : [])] };
  };
  // υπογραφές: το φύλλο 1 με του εντύπου· το φύλλο 2 με τις ίδιες, καμία ή δικές του (Ρυθμίσεις › Υπογραφές › Εξοδούχοι)
  const mode = outsSig2Of(s.settings);
  const g2 = mode === 'none' ? { sigs: [] as Sig[], def: [] as Sig[] } : mode === 'own' ? (() => { const l = sigsFor(s.settings, sigsPage2(s.settings)); return { sigs: l, def: l }; })() : undefined;
  const parts: SheetPart[] = [await part(p1, 'outs')]; if (p2) parts.push(await part(p2, 'stay', g2));
  const layout = await signSheets(wb, parts, s, 'outs', sigs, warnings);
  return { name, data: await wb.save({ lowerOrd: true }), warnings, layout, sheet: loc.sheet, ...(p2 ? { sheets: [loc.sheet, loc2.sheet] } : {}) };
}

// Ένα φύλλο της «Όλης της δύναμης»: οι γραμμές L στον πίνακα του template (loc), με την κεφαλίδα της μονάδας και τον τόπο/ημερομηνία
async function allSheet(wb: Workbook, s: AppState, d: ISODate, loc: OutsLoc, L: AllLine[]): Promise<{ ws: Sheet; headRefs: string[]; dateRef: string | null } | null> {
  const ws = await wb.sheet(loc.sheet);
  const vals = await wb.values(loc.sheet, 2000, 40);
  const m = mapOuts(vals, ws.merges(), s.settings.place, loc.from, loc.to);
  if (!m) return null;
  // ο τίτλος, οι πίνακες και η επικεφαλίδα του template. Στήλες: οι δικές του και δεξιά ΓΥΡΝΑ (στο Γ: ΓΙΑΤΙ ΜΕΝΕΙ)
  const raw = (c: { r: number; c: number }) => String(vals[c.r - 1]?.[c.c - 1] ?? '');
  const head = headCells(m.head, m.title?.r ?? m.hr, (r, c) => vals[r - 1]?.[c - 1] != null);
  const C = m.cols; const cols = Object.values(C); const c0 = Math.min(...cols);
  const tmg = m.title ? ws.mergeAt(refOf(m.title.c, m.title.r)) : null;
  const cLast = Math.max(...cols, tmg?.c2 ?? 0), cWhen = cLast + 1;
  // η κεφαλίδα της Ίλης πάνω από την τελευταία στήλη πάει πάνω από τη νέα τελευταία (δεξιά άκρη του πίνακα)
  head.forEach(h => { if (h.c === cLast) { const st = ws.style(refOf(h.c, h.r)); ws.set(refOf(h.c, h.r), null); h.c = cWhen; if (st != null) ws.setStyle(refOf(h.c, h.r), st); } });
  s.settings.unit.forEach((u, i) => { const h = head[i]; if (h && (i < m.head.length || u)) ws.set(refOf(h.c, h.r), u); });
  // μορφή γραμμής από το template, πριν αλλάξει οτιδήποτε
  const look = (r: number) => { const o: Record<number, number | null> = {}; for (let c = c0; c <= cLast; c++) o[c] = ws.style(refOf(c, r)); return o; };
  const hts = { head: ws.rowHeight(m.hr), data: ws.rowHeight(m.first), title: m.title ? ws.rowHeight(m.title.r) : ws.rowHeight(m.hr) };
  const sTitle = look(m.title ? m.title.r : m.hr), sHead = look(m.hr), sData = look(m.first);
  const heads: Record<number, string> = {}; for (let c = c0; c <= cLast; c++) if (vals[m.hr - 1]?.[c - 1] != null) heads[c] = raw({ r: m.hr, c });
  // η νέα στήλη: μορφή της διπλανής μέσης στήλης (η τελευταία του template μπορεί να έχει πλαίσιο μόνο από τη μία μεριά)
  const mid = (st: Record<number, number | null>) => (cLast > c0 ? st[cLast - 1] : st[cLast]) ?? st[cLast];
  type Look = Record<number, number | null>;
  const wide = (st: Look): Look => ({ ...st, [cWhen]: mid(st) ?? null });
  const wideTitle = (st: Look): Look => ({ ...st, [cLast]: mid(st) ?? st[cLast], [cWhen]: st[cLast] });   // το δεξί πλαίσιο του τίτλου πάει στη νέα τελευταία
  const grey = async (st: Look): Promise<Look> => { const o = { ...st }; for (const c of Object.keys(o).map(Number)) if (o[c] != null) o[c] = await wb.grayed(o[c]!); return o; };
  const left = async (st: Look): Promise<Look> => { const o = { ...st }; for (const c of Object.keys(o).map(Number)) if (o[c] != null) o[c] = await wb.like(o[c]!, { h: 'left' }); return o; };
  const S = { title: wideTitle(sTitle), banner: await grey(wideTitle(sTitle)), info: await left(wide(sData)), head: wide(sHead), row: wide(sData) };
  // έτοιμες γραμμές του πρώτου πίνακα (όσες έχουν τη μορφή της πρώτης, ως πριν τον τόπο)
  const stop = m.place ? m.place.r - 1 : loc.to;
  const s0 = ws.style(refOf(c0, m.first));
  let ready = 1;
  while (m.first + ready < stop && ws.style(refOf(c0, m.first + ready)) === s0 && s0 != null && !cols.some(c => { const x = ws.raw(refOf(c, m.first + ready)); return x && x.inner && !x.inner.includes('<f'); })) ready++;
  // γραμμές: τίτλος (αν το template δεν έχει, μπαίνει μία πάνω από την επικεφαλίδα), όσες πάνε πριν την πρώτη επικεφαλίδα, η λίστα του πρώτου πίνακα, τα υπόλοιπα
  const up = m.title ? 0 : 1;
  if (up) ws.insertRows(m.hr - 1, 1, m.hr, wb);
  const titleRow = m.title ? m.title.r : m.hr, H = m.hr + up, F = m.first + up;
  const h0 = L.findIndex(x => x.k === 'head'), pre = h0 - 1;
  if (pre > 0) ws.insertRows(titleRow, pre, H, wb);
  const F2 = F + pre;
  let R0 = 0; while (L[h0 + 1 + R0]?.k === 'row') R0++;
  let gone = 0;
  for (let r = F2 + ready - 1; r >= F2 + R0; r--) { if (!ws.deleteRow(r, wb)) break; gone++; }
  const eff = Math.max(R0, ready - gone), n0 = eff - (ready - gone);
  if (n0 > 0) ws.insertRows(F2 + ready - gone - 1, n0, F2 + ready - gone - 1, wb);
  const e0 = F2 + eff - 1, E = L.length - (h0 + 1 + R0);
  ws.insertRows(e0, E, e0, wb);
  const placeRow = m.place ? m.place.r + up + pre - gone + n0 + E : 0;
  const rowOf = (i: number) => (i <= h0 + R0 ? titleRow + i : e0 + (i - h0 - R0));
  const put = (r: number, st: Look) => { for (let c = c0; c <= cWhen; c++) if (st[c] != null) ws.setStyle(refOf(c, r), st[c]!); };
  const titleC = m.title ? m.title.c : c0;
  if (tmg) ws.removeMerge(tmg);
  // Παρατηρήσεις: η κατάσταση (άδεια, ΔΝ, έξοδος) με τις λέξεις των άλλων μορφών, η παρατήρηση της μέρας και η ΠΡΟΣΟΧΗ του γραφείου
  // Στο Γ (εκτός Γ4) οι καταστάσεις που δεν κόβουν την έξοδο (ΕΑ, ΕΟ, κωλυόμενος που βγαίνει…) δεν είναι «γιατί μένει» (Michael, 2/11):
  // γράφονται στις Παρατηρήσεις
  const stayOf = (x: DayRow) => statusesFrom(live(s), x.p.id, d, outMinOn(s, d));
  const notWhy = (x: DayRow) => (x.g[0] === 'G' && x.g !== 'G4' ? stayOf(x).filter(y => !statNoOut(y, s.settings.lists)).map(y => statusLbl(y, s.settings.lists)) : []);
  const noteOf = (x: DayRow) => [
    x.lv ? (x.st ? statusLbl(x.lv, s.settings.lists) : norm(withNote(statusLbl(x.lv, s.settings.lists), outNoteOf(s, d, x.p.id)))) : '',
    x.st ? outsNote(s, d, x.p.id, x.st, false) : '', ...new Set(notWhy(x)), x.warn || ''].filter(Boolean).join(', ');
  // ΓΥΡΝΑ (Α, Β): όπως το «Ποιοι γυρίζουν και πότε»· ΓΙΑΤΙ ΜΕΝΕΙ (Γ): υπηρεσία με ώρες, ποινή, ΣΤΕΠ…, ή πότε γυρνά (Γ4)
  const whyOf = (x: DayRow) => (x.g[0] !== 'G' ? (x.r ? retTxt(x.r) : '') : x.g === 'G4' ? (x.r ? retNote(x.r) : '') : stayNote(s, d, x.p, stayOf(x).filter(y => statNoOut(y, s.settings.lists)), true));
  // Δ: ΠΟΤΕ στις πρώτες στήλες, ΠΛΗΘΟΣ στη στήλη του θαλάμου, Α/Α στις υπόλοιπες
  const cPl = C.room != null && C.room > c0 + 1 && C.room < cLast ? C.room : Math.max(c0 + 1, cLast - 1);
  const span = (r: number, a: number, b: number) => { if (b > a) ws.addMerge(refOf(a, r) + ':' + refOf(b, r)); };
  L.forEach((ln, i) => {
    const r = rowOf(i); ws.dropCells(r);
    if (ln.k === 'gap') { ws.setRowHeight(r, 12); return; }
    if (ln.k === 'title' || ln.k === 'sub' || ln.k === 'banner') {
      const bn = ln.k === 'banner', c = bn ? c0 : titleC;
      ws.setRowHeight(r, hts.title); put(r, bn ? S.banner : S.title); ws.set(refOf(c, r), ln.text);
      if (bn || tmg || titleC === c0) span(r, bn ? c0 : Math.min(tmg?.c1 ?? c0, c), cWhen);
    } else if (ln.k === 'info') {
      ws.setRowHeight(r, hts.data); put(r, S.info); ws.set(refOf(c0, r), ln.text); span(r, c0, cWhen);
    } else if (ln.k === 'head') {
      ws.setRowHeight(r, hts.head); put(r, S.head);
      for (const c of Object.keys(heads).map(Number)) ws.set(refOf(c, r), heads[c]);
      ws.set(refOf(cWhen, r), ln.why ? 'ΓΙΑΤΙ ΜΕΝΕΙ' : 'ΓΥΡΝΑ');
    } else if (ln.k === 'dhead' || ln.k === 'drow') {
      const dh = ln.k === 'dhead'; ws.setRowHeight(r, dh ? hts.head : hts.data);
      const st = (c: number) => (dh ? S.head : c === cPl ? S.row : S.info)[c];
      for (let c = c0; c <= cWhen; c++) if (st(c) != null) ws.setStyle(refOf(c, r), st(c)!);
      const t = dh ? ['ΠΟΤΕ', 'ΠΛΗΘΟΣ', 'Α/Α'] : ln.cols!;
      ws.set(refOf(c0, r), t[0]); ws.set(refOf(cPl, r), t[1]); ws.set(refOf(cPl + 1, r), t[2]);
      span(r, c0, cPl - 1); span(r, cPl + 1, cWhen);
    } else {
      ws.setRowHeight(r, hts.data); put(r, S.row);
      const x = ln.x;
      if (!x) { const c = C.name ?? C.who ?? C.last; if (c != null) ws.set(refOf(c, r), '—'); return; }
      const p = x.p; const set = (key: string, v: string | number | null | undefined) => { const c = C[key]; if (c != null) ws.set(refOf(c, r), v ?? ''); };
      set('aa', ln.no); set('rank', rankTxt(p)); set('spec', p.spec); set('last', p.last); set('first', p.first + (C.father != null ? '' : fatherTxt(p)));
      set('father', p.father); set('name', fullName(p)); set('who', who(p)); set('room', p.room ?? ''); set('phone', p.phone); set('asm', p.asm); set('si', p.si);
      set('note', noteOf(x)); ws.set(refOf(cWhen, r), whyOf(x));
    }
  });
  // οι γραμμές του template που περίσσεψαν στον πρώτο πίνακα: άδειες, με τη μορφή της γραμμής
  for (let r = F2 + R0; r <= e0; r++) { ws.dropCells(r); ws.setRowHeight(r, hts.data); put(r, S.row); }
  // πλάτος της νέας στήλης (φαρδαίνει κι άλλο όσο χρειάζεται στην αποθήκευση), εκτύπωση σε πλάτος μίας σελίδας και περιοχή εκτύπωσης
  if (ws.colWidth(cWhen) < 38) ws.setColWidth(cWhen, 38);
  ws.fitTall(); wb.printWidenTo(loc.sheet, cWhen); wb.limitTables(ws, e0);   // ο πίνακας του Excel στο template μένει ο πρώτος
  const dateRef = m.place ? refOf(m.place.c, placeRow) : null;
  if (dateRef) ws.set(dateRef, s.settings.place + ', ' + dmy(d).replace(/\//g, '-'));
  const headRefs = head.slice(0, Math.max(m.head.length, s.settings.unit.filter(Boolean).length)).map(h => refOf(h.c, h.r));
  return { ws, headRefs, dateRef };
}
