// biome-ignore-all format: dense table-style code, kept line for line as in main (a formatter would triple its length)
// The back side and the loose texts of the front in the adaptive ΗΚΑΙ/ΗΚΑΛ (the unit's own template). Called by fillAdaptive; every write is a planned write
// that goes through safeWrite, so a formula, a label or the middle of a merge is never touched. Never written, in any case:
//   the columns of ΕΙΣΗΓΗΣΗ / ΑΠΟΦΑΣΗ (ΥΔΚΤΟΥ / ΔΚΤΟΥ) and «ΕΛΑΒΑ ΓΝΩΣΗ» (the bug of a unit's file: lines written over «ΕΙΣΗΓΗΣΗ»)
//   a category the form has no section for: it is counted and reported, not put in another section
// Lines that do not fit the rows of a section continue on a copy of the template's own continuation sheet («ΕΠΕΚΤΑΣΗ ΣΕΛΙΔΑΣ»), if it has one, else they are reported.
import { dayGuards } from '../core/duty/liveGuards';
import { soldierOn } from '../core/people/strengthDay';
import type { Workbook } from './xlsx';
import { cellStyleOf, colName, splitRef, toSerial, type XlValue } from './xlsx';
import { mapHkBack, type HkBack } from './tplmap';
import { textPx } from './textfit';
import type { PlannedWrite } from './safeWrite';
import type { SheetModel } from '../shared/sheetModel';
import type { Lexicon } from '../shared/lexicon';
import { phraseKey } from '../shared/lexicon';
import type { TplProfile } from '../core/model/tplStore';
import type { AppState } from '../shared/domain';
import { fullName, hkOn, type Person } from '../shared/domain';
import { hkDate, type ISODate } from '../shared/dates';
import { movesOn, hkOrganLists, hkaiAdikLines, hkaiDiaLines, hkaiEgrLines, hkaiLeaveLines, hkaiReqLines, lineText, outReason, personLine } from '../shared/hkaiText';
import { hkPunLines } from '../core/hkai/hkaiCadreChanges';
import { hkWho } from '../shared/punish';
import { postBy } from '../shared/rules';
import { rankTxt } from '../shared/ranks';
import { hkOffLine } from '../core/cadre/hkOff';
import { organNames } from '../core/forms/textWords';
import { lyName } from '../core/duty/lySeats';
import { hkOwnLines } from '../core/hkai/hkOwnParts';
import { hkaiVeh, vehHkai, vehRowOf, vehicleRows } from '../core/assets/vehicles';
import { assetCfgOf, catOf } from '../core/assets/assets';
import { upper, upperKey } from '../shared/text';
import { SEC_NAME, continuationOf, dateIn, formatOf, frontTexts, numLabel, pickBack, slotsOfContinuation, wrapText, type BackForm, type BackFormat, type BackSection, type SecId, type Slot } from '../core/excel-in/backForm';
import { sigsCustom, sigsFor, sigsSaved, type Sig } from '../shared/sigs';

export interface Entry { sec: SecId; text: string; numbered: boolean }
export interface SecReport { id: SecId; text: string; ref: string; state: 'sure' | 'suggest'; layout: 'right' | 'below'; rows: number; entries: number; lines: number; placed: number; moved: number; unplaced: number; comment?: string }
export interface BackReport {
  sheet: string | null; sections: SecReport[]; missing: { id: SecId; n: number }[]; continuation: { sheet: string; pages: string[] } | null;
  blocks: BackForm['blocks'] | null; front: { title: boolean; date: boolean; sigs: number };
}
export const emptyBack = (): BackReport => ({ sheet: null, sections: [], missing: [], continuation: null, blocks: null, front: { title: false, date: false, sigs: 0 } });

// ------------------------------------------------------------------ what the app writes in each section of the back side
const stripNo = (t: string) => t.replace(/^\d{1,3}\.\s+/, '');
export function backEntries(s: AppState, d: ISODate, f: BackFormat): Entry[] {
  const out: Entry[] = []; const hasNo = (t: string) => /^\d{1,3}\.\s/.test(t);
  const add = (sec: SecId, lines: { t: string }[][], mk?: (i: number, t: string) => string | null) => {
    for (const [i, l] of lines.entries()) { const raw = lineText(l); const numbered = hasNo(raw); const t0 = stripNo(raw); const t = (numbered && mk ? mk(i, t0) : null) ?? t0; out.push({ sec, text: dateIn(t, f.date), numbered }); }
  };
  // person format of the unit's form: «<ΒΑΘΜΟΣ> (<ΟΠΛΟ>) <ΕΠΩΝΥΜΟ> <ΟΝΟΜΑ> (<ΣΑ|ΑΜ|ΕΠΟ> :<αριθμός>) : <πρόταση>»
  const person = f.line === 'person';
  const spaced = (t: string) => { const i = t.indexOf(': '); return i > 0 ? t.slice(0, i) + ' : ' + t.slice(i + 2) : t; };
  const moves = (sec: 'enroll' | 'delete') => {
    const field = sec === 'enroll' ? 'inOn' : 'outOn'; const ps = movesOn(s, field, d); const ls = sec === 'enroll' ? hkaiEgrLines(s, d) : hkaiDiaLines(s, d);
    add(sec, ls, !person ? undefined : (i, t) => {
      const p = ps[i]; if (!p) return spaced(t);
      const tag = p.origin === 'ΕΠΟΠ' ? 'ΕΠΟ' : 'ΣΑ'; const who = upper([rankTxt(p), p.spec ? '(' + p.spec + ')' : '', p.last, p.first].filter(Boolean).join(' '));
      const why = sec === 'delete' ? outReason(p).replace(/[.\s]+$/, '') : personLine(p).includes(': ') ? '' : (t.split(': ')[1] || '').replace(/\.$/, '');
      const base = (sec === 'enroll' ? 'ΕΓΓΡΑΦΕΤΑΙ ΣΤΗΝ ΔΥΝΑΜΗ ΤΗΝ ' : 'ΔΙΑΓΡΑΦΕΤΑΙ ΑΠΟ ΤΗΝ ΔΥΝΑΜΗ ΤΗΝ ') + hkDate(d);
      return who + (p.asm ? ' (' + tag + ' :' + p.asm + ')' : '') + ' : ' + base + (why ? ', ' + upper(why) : '') + '.';
    });
  };
  moves('enroll'); moves('delete');
  add('leaves', hkaiLeaveLines(s, d), person ? (_i, t) => spaced(t) : undefined);
  add('punish', hkPunLines(s, d), person ? (_i, t) => spaced(t) : undefined);
  add('requests', hkaiReqLines(s, d), person ? (_i, t) => spaced(t) : undefined);
  add('misc', hkaiAdikLines(s, d), person ? (_i, t) => spaced(t) : undefined);
  const pm = new Map(s.people.map(p => [p.id, p] as const));
  for (const x of s.statuses) if (x.type === 'NOS' && x.from === d && pm.has(x.pid) && soldierOn(s, pm.get(x.pid)!, d)) {
    const t = upper(hkWho(pm.get(x.pid)!)) + (person ? ' : ' : ': ') + 'ΕΙΣΗΧΘΗ ΣΕ ΝΟΣΟΚΟΜΕΙΟ ΤΗΝ ' + hkDate(d) + '.';
    out.push({ sec: 'misc', text: dateIn(t, f.date), numbered: true });
  }
  const loi = s.hkaiManual?.[d]?.text?.loi?.trim(); if (loi) out.push({ sec: 'misc', text: loi, numbered: false });
  for (const line of hkOwnLines(s, d)) out.push({ sec: 'misc', text: line, numbered: false });
  return out;
}

// ------------------------------------------------------------------ the plan
export interface ExtraPlan { plan: PlannedWrite[]; warnings: string[]; report: BackReport; blocked: (w: PlannedWrite) => boolean }
const FONT = { name: 'Calibri', sz: 11, b: false };
const MDW = 7;
const ref0 = (r: number, c: number) => colName(c + 1) + (r + 1);
/** What the planning of the extras collects: the writes, the warnings and the report. */
interface Run { plan: PlannedWrite[]; warnings: string[]; rep: BackReport }
type Sheet0 = Awaited<ReturnType<Workbook['sheet']>>;

// the rows of a section are the rows of the printed form: cells that carry a style (borders). A first row that has none = a form without formatting: nothing is cut.
const styled = (w: Sheet0, sl: Slot) => { const x = cellStyleOf(w, ref0(sl.r, sl.c)); return x != null && x !== 0; };
const trim = (w: Sheet0, slots: Slot[]) => { if (!slots.length || !styled(w, slots[0])) return slots; const i = slots.findIndex(x => !styled(w, x)); return i < 0 ? slots : slots.slice(0, i); };
const widthOf = (sl: Slot, w: Sheet0) => { let px = 0; for (let c = sl.c; c <= sl.c2; c++) px += Math.floor(w.colWidth(c + 1) * MDW); return Math.max(40, px - 8); };

// ---- title, date and signatures (the blank parts of the template's own lines)
function frontPart(run: Run, sheets: SheetModel[], front: string, pick: ReturnType<typeof pickBack>, s: AppState, d: ISODate, fmt: BackFormat, o: { sigs?: Sig[] | null; serial: number }): void {
  const { plan, warnings, rep } = run;
  const sigsIn = o.sigs ?? (sigsCustom(s.settings, 'hkai') ? sigsSaved(s.settings, 'hkai') : null);
  const sigs = sigsIn ? sigsFor(s.settings, sigsIn) : [];
  const texts = new Set<string>([front]); if (pick) texts.add(pick.sheet.name);
  const sigFound = new Set<string>(); const frontDates: { r: number; c: number; old: Date }[] = [];
  for (const name of texts) {
    const sh = sheets.find(x => x.name === name)!;
    const fp = frontTexts(sh, { unit: s.settings.unitName || '', place: s.settings.place || '', d, fmt: fmt.date, sigs, serial: o.serial });
    for (const w of fp.writes) plan.push({ sheet: w.sheet, r: w.r, c: w.c, value: w.value, exact: true, over: w.over });
    warnings.push(...fp.warnings); for (const t of fp.sigsDone) sigFound.add(t);
    rep.front.title ||= fp.found.title; rep.front.date ||= fp.found.date; rep.front.sigs = Math.max(rep.front.sigs, fp.found.sigs);
    if (name === front) frontDates.push(...fp.dates);
    if (name === front && !fp.found.title) warnings.push('Δεν βρέθηκε τίτλος «Ημερήσια αναφορά…» στο έντυπο: η ημερομηνία δεν γράφτηκε στον τίτλο');
  }
  // the same date in the same place of the other sheets (e.g. a back side with a date in U4 like the front): only a date cell,
  // not a formula, within a month of the old date of the front
  if (frontDates.length) for (const x of sheets) {
    if (x.name === front) continue;
    for (const f of frontDates) {
      const v = x.rows[f.r]?.[f.c]; if (!(v instanceof Date) || x.fx.has(f.r + ':' + f.c) || Math.abs(v.getTime() - f.old.getTime()) > 31 * 86400000) continue;
      if (plan.some(w => w.sheet === x.name && w.r === f.r && w.c === f.c)) continue;
      plan.push({ sheet: x.name, r: f.r, c: f.c, value: o.serial, exact: true, over: '' });
    }
  }
  for (const x of sigs) if (x.name && x.title && !sigFound.has(x.title)) warnings.push('Η υπογραφή «' + [x.art, x.title].filter(Boolean).join(' ') + '» δεν βρέθηκε στο έντυπο (ή δεν έχει γραμμή για το όνομα): το όνομα δεν γράφτηκε');
}

// ---- which section gets which category: the entries of each section; a category with no section is counted and reported
function assignEntries(run: Run, form: BackForm, entries: Entry[]): Map<SecId, Entry[]> {
  const { warnings, rep } = run;
  const secOf = (id: SecId): BackSection | undefined => form.sections.find(x => x.id === id && x.state === 'sure');
  const target = (id: SecId): SecId | null => (id === 'leaves' ? (secOf('leaves') ? 'leaves' : secOf('absences') ? 'absences' : null) : secOf(id) ? id : null);
  const by = new Map<SecId, Entry[]>(); const lost = new Map<SecId, number>();
  for (const e of entries) { const t = target(e.sec); if (!t) { lost.set(e.sec, (lost.get(e.sec) || 0) + 1); continue; } by.set(t, [...(by.get(t) || []), e]); }
  for (const [id, n] of lost) {
    const sug = form.sections.find(x => (x.id === id || (id === 'leaves' && x.id === 'absences')) && x.state === 'suggest');
    rep.missing.push({ id, n });
    warnings.push(sug ? 'Η ενότητα «' + sug.text + '» του εντύπου δεν είναι σίγουρη (Πρόταση στην οθόνη «Πρότυπο μονάδας»): ' + n + ' γραμμές «' + SEC_NAME[id] + '» δεν γράφτηκαν'
      : 'Το έντυπο δεν έχει ενότητα «' + SEC_NAME[id] + '»: ' + n + ' γραμμές δεν γράφτηκαν');
  }
  return by;
}

// ---- the lines of each section into its rows; returns the lines that did not fit
function placeSections(run: Run, form: BackForm, by: Map<SecId, Entry[]>, ws: Sheet0, fmt: BackFormat): { sec: BackSection; lines: string[][] }[] {
  const { plan, rep } = run;
  const over: { sec: BackSection; lines: string[][] }[] = [];   // entries (as wrapped rows) that did not fit
  for (const sec of form.sections.filter(x => x.state === 'sure')) {
    const es = by.get(sec.id) || []; const sr: SecReport = { id: sec.id, text: sec.text, ref: ref0(sec.r, sec.c), state: sec.state, layout: sec.layout, rows: sec.slots.length, entries: es.length, lines: 0, placed: 0, moved: 0, unplaced: 0, ...(sec.comment ? { comment: sec.comment } : {}) };
    rep.sections.push(sr); if (!es.length) continue;
    let n = 0; const rows: string[][] = es.map(e => { const t = (e.numbered ? numLabel(++n, fmt) + ' ' : '') + e.text; return [t]; });
    if (sec.layout === 'right') {
      const sl = sec.slots[0]; plan.push({ sheet: form.sheet, r: sl.r, c: sl.c, value: rows.map(x => x[0]).join('\n') }); sr.lines = es.length; sr.placed = es.length; continue;
    }
    const sl0 = sec.slots[0]; const max = sl0 ? widthOf(sl0, ws) : 0; const meas = (t: string) => textPx(t, FONT);
    const wrapped = rows.map(x => (max ? wrapText(x[0], meas, max) : [x[0]]));
    sr.lines = wrapped.reduce((a, x) => a + x.length, 0);
    let at = 0; let spilled = false; const rest: string[][] = [];
    for (const w of wrapped) {
      if (!spilled && at + w.length <= sec.slots.length) { for (const [i, t] of w.entries()) plan.push({ sheet: form.sheet, r: sec.slots[at + i].r, c: sec.slots[at + i].c, value: t }); at += w.length; sr.placed += 1; }
      else { spilled = true; rest.push(w); }
    }
    if (rest.length) over.push({ sec, lines: rest });
    sr.unplaced = rest.length;
  }
  return over;
}

// ---- the rest on copies of the continuation sheet
async function spillToContinuation(run: Run, wb: Workbook, sheets: SheetModel[], form: BackForm, over: { sec: BackSection; lines: string[][] }[]): Promise<void> {
  const { plan, warnings, rep } = run;
  const cont = form.continuation; const pages: string[] = []; const left = new Map<SecId, number>();
  if (over.length) {
    const csh = cont ? sheets.find(x => x.name === cont) : null; const cws = cont ? await wb.sheet(cont) : null;
    const cslots = csh && cws ? trim(cws, slotsOfContinuation(csh)) : [];
    if (csh && cws && cslots.length >= 2) {
      let page: string | null = null; let at = 0; const cap = cslots.length;
      const newPage = async () => { const nm = (cont!.length > 20 ? cont!.slice(0, 20) : cont!) + ' (' + (pages.length + 1) + ')'; const w = await wb.cloneSheet(cont!, nm); pages.push(w.name); page = w.name; at = 0; };
      for (const { sec, lines } of over) {
        const sr = rep.sections.find(x => x.id === sec.id)!; let head = false;
        for (const w of lines) {
          if (w.length + 1 > cap) { left.set(sec.id, (left.get(sec.id) || 0) + w.length); continue; }
          if (!page || at + w.length + (head ? 0 : 1) > cap) { if (pages.length >= 8) { left.set(sec.id, (left.get(sec.id) || 0) + w.length); continue; } await newPage(); head = false; }
          if (!head) { plan.push({ sheet: page!, r: cslots[at].r, c: cslots[at].c, value: sec.text.replace(/\s+/g, ' ').trim() }); at++; head = true; }
          for (const [i, t] of w.entries()) plan.push({ sheet: page!, r: cslots[at + i].r, c: cslots[at + i].c, value: t }); at += w.length; sr.moved++; sr.unplaced--;
        }
      }
      rep.continuation = { sheet: cont!, pages };
    }
    if (!rep.continuation) for (const { sec, lines } of over) left.set(sec.id, lines.reduce((a, w) => a + w.length, 0));
    for (const x of rep.sections) if (x.unplaced > 0) { const n = left.get(x.id) || 0; warnings.push('Στην ενότητα «' + x.text + '» δεν χωράνε ' + n + ' γραμμές' + (cont ? '' : ' (το έντυπο δεν έχει σελίδα συνέχειας)') + ': δεν γράφτηκαν'); }
  }
}

// ---- the left column: officers of the day, guards, vehicles (found by their labels, as the bundled form does)
// on the sheet of the back side; what is not there, on the other sheets of the book (a unit with the ΜΕΤΑΒΟΛΕΣ on the front page and
// the guards/vehicles on the «Πίσω Όψη», Michael 18/11)
type Found = { sheet: string; B: HkBack; rows: XlValue[][] };
async function leftColumn(run: Run, wb: Workbook, sheets: SheetModel[], form: BackForm, s: AppState, d: ISODate): Promise<void> {
  const { plan, warnings } = run;
  const found: Found[] = [];
  for (const name of [form.sheet, ...sheets.map(x => x.name).filter(n => n !== form.sheet)]) {
    const w = await wb.sheet(name); const rv = await wb.values(name, 400, 40) as XlValue[][];
    found.push({ sheet: name, B: mapHkBack(rv, w.merges(), s.settings.place), rows: rv });
  }
  const at = (k: keyof HkBack) => found.find(x => x.B[k]);
  const put = (k: keyof HkBack, v: string | number | null, what: string, from = at(k)) => {
    const refS = from?.B[k];
    if (!from || !refS) { if (v != null && v !== '') warnings.push('Το έντυπο δεν έχει «' + what + '»: δεν γράφτηκε'); return; }
    const { r, c } = splitRef(refS); plan.push({ sheet: from.sheet, r: r - 1, c: c - 1, value: v });
  };
  const off = hkOffLine(s, d); if (off) put('off', off, 'Αξιωματικοί:');
  const og = hkOrganLists(s, d);
  const who = (p: Person) => [rankTxt(p), p.spec ? '(' + p.spec + ')' : '', fullName(p)].filter(Boolean).join(' ');
  for (const k of ['ly', 'dy'] as const) { const names = organNames(s, og[k], who); if (names) put(k, lyName(s.settings, k, d) + ': ' + names, 'Υπαξιωματικοί:'); }
  const g = dayGuards(s, d) || {}; let night = 0, day24 = 0;
  for (const k in g) { const p = postBy(s, k); if (!p) continue; if (p.kind === 'th' || p.kind === 'sk' || p.kind === 'op') night++; else day24++; }
  if (hkOn(s.settings, 'grd')) { put('night', night || null, 'Νυκτοφρουρές'); put('day24', day24 || null, '24ώρες'); }
  const v = hkaiVeh(s, d);
  const vf = at('vType');
  if (hkOn(s.settings, 'veh') && v) {
    // the table of the unit has its OWN vehicle types: the numbers go only to the row whose type is the one given, never to another type's row
    const typeCell = vf ? splitRef(vf.B.vType!) : null; const have = typeCell ? String(vf!.rows[typeCell.r - 1]?.[typeCell.c - 1] ?? '').trim() : '';
    if (have && v.type && phraseKey(have) !== phraseKey(v.type)) {
      if (!vehTable(run, sheets, s, d, vf!, typeCell!)) warnings.push('Στον πίνακα οχημάτων η πρώτη γραμμή είναι «' + have + '», όχι «' + v.type + '»: τα οχήματα δεν γράφτηκαν');
    } else if (have && !v.type) warnings.push('Στον πίνακα οχημάτων δεν ξέρω ποιο είδος είναι τα νούμερα: δεν γράφτηκαν');
    else {
      if (v.type && !have) put('vType', v.type, 'Είδη οχημάτων', vf);
      for (const [k, x, w] of [['vProv', v.prov, 'Προβλέπονται'], ['vKin', v.kin, 'Σε κίνηση'], ['vMaint', v.maint, 'Για συντήρηση'], ['vDmg', v.dmg, 'Λόγω βλάβης']] as const) put(k, x ?? null, w + ' (οχήματα)', vf);
    }
  }
}

// A table with one row per kind of the unit («1/4 τόνων», «3/4 τόνων»… «ΣΥΝΟΛΟ»): every vehicle of the register goes to the row of its kind
// (vehRowOf). Only with «Από το μητρώο οχημάτων»; the numbers typed by hand are one kind and are not shared among rows.
function vehTable(run: Run, sheets: SheetModel[], s: AppState, d: ISODate, f: Found, tc: { r: number; c: number }): boolean {
  const { plan, warnings } = run;
  const labels: { r: number; t: string }[] = []; let total: number | null = null;
  for (let r = tc.r; r < tc.r + 12; r++) {
    const t = String(f.rows[r - 1]?.[tc.c - 1] ?? '').replace(/\s+/g, ' ').trim(); if (!t) break;
    if (/^ΣΥΝΟΛ/.test(upperKey(t))) { total = r; break; } labels.push({ r, t });
  }
  if (labels.length < 2) return false;
  if (!s.settings.hkai?.vehReg) { warnings.push('Ο πίνακας οχημάτων του εντύπου έχει γραμμή ανά είδος («' + labels.map(x => x.t).join('», «') + '»): γεμίζει μόνο με «Από το μητρώο οχημάτων» (ΗΚΑΙ › Στήσιμο › Πίσω σελίδα)· δεν γράφτηκε'); return true; }
  const cfg = assetCfgOf(s.settings); const idx = new Map<string, number | null>(); let none = 0, many = 0;
  for (const r of vehicleRows(s)) { const i = vehRowOf(r, labels.map(x => x.t), catOf(cfg, r.a.cat)?.name || ''); idx.set(r.key, i); if (i == null) none++; else if (i < 0) many++; }
  const model = sheets.find(x => x.name === f.sheet); const isF = (r: number, c: number) => !!model?.fx.has((r - 1) + ':' + (c - 1));
  const cols = (['vProv', 'vKin', 'vMaint', 'vDmg'] as const).map(k => (f.B[k] ? splitRef(f.B[k]!).c : null));
  const sum = [0, 0, 0, 0];
  for (const [i, l] of labels.entries()) {
    const x = vehHkai(s, d, r => idx.get(r.key) === i)!;
    for (const [j, n] of [x.prov ?? 0, x.kin ?? 0, x.maint ?? 0, x.dmg ?? 0].entries()) { sum[j] += n; const c = cols[j]; if (c != null && !isF(l.r, c)) plan.push({ sheet: f.sheet, r: l.r - 1, c: c - 1, value: n || null }); }
  }
  if (total != null) for (const [j, n] of sum.entries()) { const c = cols[j]; if (c != null && !isF(total, c)) plan.push({ sheet: f.sheet, r: total - 1, c: c - 1, value: n }); }
    if (none) warnings.push((none === 1 ? '1 όχημα δεν ταιριάζει' : none + ' οχήματα δεν ταιριάζουν') + ' σε γραμμή του πίνακα οχημάτων («' + labels.map(x => x.t).join('», «') + '») και δεν μετρήθηκε/αν. Γράψε στον τύπο του οχήματος ή σε ένα πεδίο του το είδος της γραμμής (π.χ. «1/4»)');
    if (many) warnings.push((many === 1 ? '1 όχημα ταιριάζει' : many + ' οχήματα ταιριάζουν') + ' σε περισσότερες από μία γραμμές του πίνακα οχημάτων και δεν μετρήθηκε/αν');
  return true;
}

export async function planExtras(wb: Workbook, sheets: SheetModel[], front: string, lex: Lexicon, s: AppState, d: ISODate, profile: TplProfile | null, o: { sigs?: Sig[] | null }): Promise<ExtraPlan> {
  const fmt = formatOf(profile?.back); const run: Run = { plan: [], warnings: [], rep: emptyBack() };
  const bo = { lex, ...(profile?.back?.accepted ? { accepted: profile.back.accepted } : {}), ...(profile?.ours ? { ours: profile.ours } : {}) };
  const pick = pickBack(sheets, bo, front);
  const entries = backEntries(s, d, fmt);
  const protectedCols = pick?.form.protectedCols ?? new Set<number>();
  const blocked = (w: PlannedWrite) => !!pick && w.sheet === pick.sheet.name && protectedCols.has(w.c);
  frontPart(run, sheets, front, pick, s, d, fmt, { ...o, serial: toSerial(d, wb.date1904) });
  if (!pick) { if (entries.length) run.warnings.push('Δεν βρέθηκε πίσω όψη με ενότητες (Εγγραφές, Διαγραφές, Αιτήσεις…): ' + entries.length + ' γραμμές δεν γράφτηκαν'); return { plan: run.plan, warnings: run.warnings, report: run.rep, blocked }; }
  const { form } = pick; run.rep.sheet = form.sheet; run.rep.blocks = form.blocks;
  const ws = await wb.sheet(form.sheet);
  for (const sec of form.sections) if (sec.layout === 'below') sec.slots = trim(ws, sec.slots);
  const over = placeSections(run, form, assignEntries(run, form, entries), ws, fmt);
  if (over.length) await spillToContinuation(run, wb, sheets, form, over);
  await leftColumn(run, wb, sheets, form, s, d);
  return { plan: run.plan, warnings: run.warnings, report: run.rep, blocked };
}
void continuationOf;
