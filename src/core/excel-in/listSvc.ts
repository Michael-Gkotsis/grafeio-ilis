// biome-ignore-all format: dense table-style code, kept line for line as in main (reformatted it breaks the size limits of rule 6; a later PR splits it)
// The service list of ANOTHER unit written as a LIST (unit templates, phase 3b): the word of the post in the first row of each
// block, the numbers under it (1ο, 2ο…), maybe a shift column (Φ/Κ), and the rank / name columns found from the DATA (the header
// can sit in another column).
// Purpose: `detectSvc` (finds the blocks), `svcTargets` / `matchSvc` (which block is which service of the app), `planSvc` (the
//   writes for one day).
// Does NOT: read or write any file (src/main/tplLists.ts and `safeWrite` do) or write anything it is not sure of: «Πρόταση» and
//   «Δεν το ξέρω» blocks stay empty until the user maps them.
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (src/shared/unitLists.ts, #371).
// Covering test: test/unit-lists.test.ts.
import { lyKeys, lyName } from '../duty/lySeats';
import { noReprimands } from '../people/reprimand';
import { Grid, key as cellKey, type SheetModel } from './sheetModel';
import type { Lexicon } from './lexicon';
import { blocksOf } from '../model/settingsAccess';
import { blockGroups } from '../model/blocks';
import { TYPES, coversDay, type Status, type TypeKey } from '../model/status';
import type { Person } from '../model/person';
import type { Phase, Post } from '../model/duty';
import type { AppState } from '../model/state';
import type { ListProfile } from '../model/tplStore';
import { seatMap, strengthOn } from '../duty/indexes';
import { dutyMin, statusesOn } from '../duty/statuses';
import { rankTxt } from '../people/ranks';
import { isAway } from '../people/kinds';
import { backBy } from '../statuses/hours';
import type { ISODate } from '../lib/dates';
import { addContRows } from './listSvcCont';
import { assignPosts } from './listSvcPosts';
import { readMultiBlock } from './listMultiValue';
import { NUM_LABEL, TIMEY, lexOf, mergeStart, nameOf, nk, oursKey, rankLike, txt, type ColPick, type NameFmt, type Sure, type Write } from './listCommon';

const nameLike = (lex: Lexicon, t: string): boolean => { const x = nk(t); return x.length >= 3 && /\p{L}{2}/u.test(x) && !TIMEY.test(x) && !NUM_LABEL.test(x) && !rankLike(lex, t) && !/^(ΩΡΕΣ|ΩΡΗ|ΝΟ|Α\/Α|ΒΑΘΜΟΣ|ΟΝΟΜΑΤΕΠΩΝΥΜΟ)$/.test(x); };

// ------------------------------------------------------------------ the service list as a LIST
export type SvcRole = 'label' | 'num' | 'hours' | 'shift' | 'rank' | 'name';
export const SVC_ROLES: SvcRole[] = ['num', 'hours', 'shift', 'rank', 'name'];
export const SVC_ROLE_LABEL: Record<SvcRole, string> = { label: 'Θέση (λέξη του μπλοκ)', num: 'Νούμερο (1ο, 2ο…)', hours: 'Ώρες', shift: 'Βάρδια (Φ/Κ…)', rank: 'Βαθμός', name: 'Ονοματεπώνυμο' };
export interface SvcRow { r: number; num: number | null; shift: string; cont?: boolean }   // cont: a row covered by the vertical merge of the number (the 2nd person of the same number)
export interface SvcBlock { key: string; label: string; occ: number; r: number; rows: SvcRow[]; groups: number[][] }   // groups: indexes into rows (one group = one number, a pair Φ/Κ together)
export interface SvcSheet { sheet: string; header: number; title: number | null; sig: number | null; end: number; cols: Record<SvcRole, ColPick>; blocks: SvcBlock[] }

const headCol = (g: Grid, sh: SheetModel, hr: number, re: RegExp): number | null => {
  const row = sh.rows[hr] || [];
  for (let c = 0; c < row.length; c++) { const t = nk(row[c]); if (t && re.test(t)) return mergeStart(g, hr, c); }
  return null;
};
export function svcHeaderRow(sh: SheetModel): number | null {
  for (let r = 0; r < Math.min(sh.rows.length, 40); r++) {
    const ts = (sh.rows[r] || []).map(nk);
    if (ts.some(t => /^ΟΝΟΜΑΤΕΠ/.test(t)) && ts.some(t => /^ΒΑΘΜ/.test(t) || /^(ΝΟ|Α\/Α|ΑΑ)$/.test(t))) return r;
  }
  return null;
}
/** Reads the number and the shift of each row, splits a block where the numbers start again from 1, then groups the rows
 *  (one group = one number; a pair Φ/Κ stays together). Changes `blocks` in place. */
function numberRows(blocks: SvcBlock[], cell: (r: number, c: number) => string, numC: number | null, shiftC: number | null, g: Grid, end: number): void {
  for (const b of blocks) {
    let prev = 0;
    for (const x of b.rows) {
      const n = numC != null ? NUM_LABEL.exec(nk(cell(x.r, numC))) : null; x.num = n ? Number(n[1]) : null;
      x.shift = shiftC != null ? nk(cell(x.r, shiftC)) : '';
    }
    // a row under a merged number cell (B56:B57) belongs to its group even when empty (the 2nd person of the number, not a separator)
    if (numC != null) { const bi = blocks.indexOf(b); b.rows = addContRows(b.rows, g, numC, bi + 1 < blocks.length ? blocks[bi + 1].r : end); }
    // the number that starts again from 1 under the same word (ΠΕΡΙΠ… 1ο 2ο, 1ο 2ο): a second block of the same word
    const out: SvcBlock[] = []; let part: SvcRow[] = [];
    for (const x of b.rows) { if (x.num != null && prev && x.num <= prev && part.length) { out.push({ ...b, rows: part, groups: [] }); part = []; } if (x.num != null) prev = x.num; part.push(x); }
    out.push({ ...b, rows: part, groups: [] });
    if (out.length > 1) { const at = blocks.indexOf(b); blocks.splice(at, 1, ...out); }
    else b.rows = part;
  }
  // occ again (the blocks that were split) and the groups
  const occ2 = new Map<string, number>();
  for (const b of blocks) {
    b.occ = (occ2.get(b.key) || 0) + 1; occ2.set(b.key, b.occ);
    const gs: number[][] = [];
    for (const [i, x] of b.rows.entries()) {
      const pair = gs.length && (x.cont || (x.num == null && x.shift !== '' && b.rows[gs[gs.length - 1][0]].shift !== ''));
      if (pair) gs[gs.length - 1].push(i); else gs.push([i]);
    }
    b.groups = gs;
  }
}
/** Finds the service list of a sheet: the header row, the blocks and the columns (`o.cols` = the user's own choice). `null` = no list here. */
export function detectSvc(sh: SheetModel, o: { lex?: Lexicon; cols?: Record<string, number> } = {}): SvcSheet | null {
  const lex = lexOf(o.lex); const g = new Grid(sh);
  const hr = svcHeaderRow(sh); if (hr == null) return null;
  let title: number | null = null;
  for (let r = 0; r < hr; r++) if ((sh.rows[r] || []).some(v => /^ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ/.test(nk(v)))) title = r;
  // signatures: the first row with a cell that holds only «Ο» / «Η» / «ΤΟ»
  let sig: number | null = null;
  for (let r = hr + 1; r < sh.rows.length && sig == null; r++) if ((sh.rows[r] || []).some(v => /^(Ο|Η|ΤΟ|ΟΙ)$/.test(nk(v)))) sig = r;
  const end = sig ?? sh.rows.length;
  // a sheet with formulas in the rank / name columns (a list of people in rooms that pulls the people from another sheet) is not a list to write into
  { const hc = [headCol(g, sh, hr, /^ΒΑΘΜ/), headCol(g, sh, hr, /^ΟΝΟΜΑΤΕΠ/)].filter((x): x is number => x != null); let f = 0, n = 0;
    for (let r = hr + 1; r < end; r++) for (const c of hc) { if (sh.fx.has(cellKey(r, c))) { f++; n++; } else if (txt(sh.rows[r]?.[c]) !== '') n++; }
    if (n >= 4 && f / n >= 0.5) return null; }
  const width = sh.rows.reduce((w, row) => Math.max(w, row ? row.length : 0), 0);
  const cell = (r: number, c: number) => txt(sh.rows[r]?.[c]);
  // the column of the post word: on the left, with the most texts that are not numbers, hours or ranks
  const labelish = (r: number, c: number) => { const t = cell(r, c); return !!t && t !== 'DATE' && !NUM_LABEL.test(nk(t)) && !TIMEY.test(nk(t)) && !rankLike(lex, t) && /\p{L}/u.test(t); };
  const cnt: number[] = []; for (let c = 0; c < Math.min(width, 4); c++) { let n = 0; for (let r = hr + 1; r < end; r++) if (labelish(r, c)) n++; cnt.push(n); }
  const mx = Math.max(0, ...cnt); if (mx < 2) return null;
  const labelCol = o.cols?.label ?? cnt.findIndex(n => n >= Math.max(2, mx * 0.6));
  // block: a row with a word in the post column; the rows under it (without a word) are its posts
  const anyIn = (r: number, skip: number) => (sh.rows[r] || []).some((v, c) => c !== skip && txt(v) !== '');
  const blocks: SvcBlock[] = []; const occ = new Map<string, number>();
  const start = (label: string, r: number) => { const k = nk(label).replace(/[^\p{L}\d/ ]/gu, ' ').replace(/\s+/g, ' ').trim(); const n = (occ.get(k) || 0) + 1; occ.set(k, n); blocks.push({ key: k, label: label.trim().replace(/\s+/g, ' '), occ: n, r, rows: [], groups: [] }); };
  for (let r = hr + 1; r < end; r++) {
    const t = cell(r, labelCol);
    if (labelish(r, labelCol)) start(t, r);
    if (!blocks.length) continue;
    if (!anyIn(r, labelCol) && !labelish(r, labelCol)) continue;     // empty row (a separator)
    blocks[blocks.length - 1].rows.push({ r, num: null, shift: '' });
  }
  const rowsAll = blocks.flatMap(b => b.rows.map(x => x.r));
  const colScore = (c: number, f: (t: string) => boolean) => { let n = 0, tot = 0; for (const r of rowsAll) { const t = cell(r, c); if (!t) continue; tot++; if (f(t)) n++; } return { n, tot }; };
  const best = (f: (t: string) => boolean, skip: number[]): number | null => { let bc: number | null = null, bn = 0; for (let c = 0; c < width; c++) { if (skip.includes(c)) continue; const { n } = colScore(c, f); if (n > bn) { bn = n; bc = c; } } return bc; };
  const numC = o.cols?.num ?? best(t => NUM_LABEL.test(nk(t)), [labelCol]);
  const shiftC = o.cols?.shift ?? best(t => /^[ΑΒΓΔΦΚΝΠ]$/.test(nk(t)), [labelCol, numC ?? -1]);
  const hoursC = o.cols?.hours ?? best(t => TIMEY.test(nk(t)), [labelCol, numC ?? -1, shiftC ?? -1]);
  // rank and name: from the data, with the header as a hint. A disagreement = Πρόταση, never Σίγουρο.
  const g0 = g;
  const rankH = headCol(g0, sh, hr, /^ΒΑΘΜ/), nameH = headCol(g0, sh, hr, /^ΟΝΟΜΑΤΕΠ/);
  const used = [labelCol, numC ?? -1, shiftC ?? -1, hoursC ?? -1];
  const rankData = (() => { let bc: number | null = null, bs = 0; for (let c = 0; c < width; c++) { if (used.includes(c)) continue; const { n, tot } = colScore(c, t => rankLike(lex, t)); if (n >= 2 && n / tot >= 0.6 && n > bs) { bs = n; bc = c; } } return bc; })();
  const nameData = (() => { let bc: number | null = null, bs = 0; for (let c = 0; c < width; c++) { if (used.includes(c) || c === rankData) continue; const { n, tot } = colScore(c, t => nameLike(lex, t) && !blocks.some(b => nk(b.label) === nk(t))); if (n >= 2 && n / tot >= 0.6 && n > bs) { bs = n; bc = c; } } return bc; })();
  const pick = (user: number | undefined, head: number | null, data: number | null): ColPick => {
    if (user != null) return { c: user, how: 'sure', head, data };
    if (data != null && head != null) return { c: data, how: data === head ? 'sure' : 'suggest', head, data };
    if (data != null) return { c: data, how: 'suggest', head, data };
    if (head != null) return { c: head, how: 'suggest', head, data };
    return { c: null, how: 'unknown', head, data };
  };
  const rank = pick(o.cols?.rank, rankH, rankData);
  // the name: if its header and the data agree, or the data are empty (a blank template) and the header does not fall on the rank column: Σίγουρο
  let name = pick(o.cols?.name, nameH, nameData);
  if (o.cols?.name == null && nameData == null && nameH != null && nameH !== rank.c && !used.includes(nameH)) name = { c: nameH, how: rank.how === 'sure' ? 'sure' : 'suggest', head: nameH, data: null };
  if (rank.c != null && name.c === rank.c) name.how = 'unknown';
  numberRows(blocks, (r, c) => cell(r, c), numC, shiftC, g, end);
  return { sheet: sh.name, header: hr, title, sig, end, cols: { label: { c: labelCol, how: 'sure', head: null, data: labelCol }, num: pick(o.cols?.num, null, numC), hours: pick(o.cols?.hours, null, hoursC), shift: pick(o.cols?.shift, null, shiftC), rank, name }, blocks };
}

// ---- which posts the app has
export interface SvcTarget { value: string; label: string; kind: string; groups: Post[][]; posts: Post[]; kept?: boolean }   // kept: an inactive duty that stays on the form (BlockDef.keep): the block is matched but not filled
/** The services of the form (the inactive ones only when they stay on the form) and Λ/Υ, Δ/Υ as single posts. */
export function svcTargets(s: AppState, posts: Post[], phase?: string): SvcTarget[] {
  const out: SvcTarget[] = [];
  for (const b of blocksOf(s.settings, phase).filter(x => (!x.hidden || x.keep) && x.kind !== 'ly')) {
    const ps = posts.filter(p => p.block === b.id);
    if (!ps.length) { if (b.hidden && b.keep) out.push({ value: 'blk:' + b.id, label: b.name, kind: b.kind, groups: [], posts: [], kept: true }); continue; }
    out.push({ value: 'blk:' + b.id, label: b.name, kind: b.kind, groups: blockGroups(ps).map(gp => gp.map(x => ps.find(p => p.k === x.k)!)), posts: ps });
  }
  for (const k of ['ly', 'dy'] as const) {
    const keys = new Set(lyKeys(s.settings, k));
    const ps = posts.filter(x => keys.has(x.k));   // every seat of the service, one line each
    if (ps.length) out.push({ value: 'post:' + k, label: lyName(s.settings, k, undefined, (phase || undefined) as Phase | undefined), kind: 'ly', groups: ps.map(p => [p]), posts: ps });
  }
  return out;
}
// ---- states: lists of PEOPLE under the services (ΑΠΕΣΠΑΣΜΕΝΟΙ, ΝΟΣΟΚΟΜΕΙΟ, Ε.Υ…), like the ΤΙΜΩΡΗΜΕΝΟΙ / ΑΠΟΝΤΕΣ of our own ΦΡΟΥΡΑ.
// They are not services: they have no posts of the app and are filled with everybody who is in that state on the day of the form
// (values «st:…» in the profile). @decision Michael 24/11 (#390)
export const ST = 'st:';
export interface StateTarget { value: string; label: string; types: TypeKey[] | 'abs' }
export const STATE_TARGETS: StateTarget[] = [
  { value: 'st:APS', label: 'Αποσπασμένοι', types: ['APS'] },
  { value: 'st:NOS', label: 'Νοσοκομείο', types: ['NOS'] },
  { value: 'st:EY', label: 'Ε.Υ (ελεύθεροι υπηρεσίας)', types: ['EY'] },
  { value: 'st:EA', label: 'Ε.Α (ελεύθεροι ασκήσεων)', types: ['EA'] },
  { value: 'st:EO', label: 'Ε.Ο (ελεύθεροι ορθοστασίας)', types: ['EO'] },
  { value: 'st:STEP', label: 'Εισαγωγή ΣΤΕΠ', types: ['STEP'] },
  { value: 'st:PUN', label: 'Τιμωρημένοι', types: ['PUN'] },
  { value: 'st:LEAVE', label: 'Σε κανονική άδεια', types: ['LEAVE'] },
  { value: 'st:SICK', label: 'Σε αναρρωτική άδεια', types: ['SICK'] },
  { value: 'st:ADIK', label: 'Άγνοια, λιποταξία, αδικαιολόγητη απουσία', types: ['AGN', 'LIP', 'ADK'] },
  { value: 'st:ABS', label: 'Όλοι οι απόντες (άδειες, αναρρωτικές, νοσοκομείο…)', types: 'abs' }
];
// The words of the file (after nk and without punctuation): the exact word = sure, a word inside a phrase = suggestion («ΚΙΧΝΕ- ΕΥ» is not known whole)
const STATE_WORDS: [string, RegExp, RegExp][] = [
  ['st:APS', /^(ΑΠΕΣΠΑΣΜΕΝΟΙ|ΑΠΟΣΠΑΣΜΕΝΟΙ|ΑΠΕΣΠΑΣΜΕΝΟΙ ΣΕ ΑΛΛΗ ΜΟΝΑΔΑ|ΑΠΟΣΠΑΣΗ|ΑΠΟΣΠΑΣΕΙΣ)$/, /ΑΠΕΣΠΑΣΜ|ΑΠΟΣΠΑΣΜ|ΑΠΟΣΠΑΣ/],
  ['st:NOS', /^(ΝΟΣΟΚΟΜΕΙΟ|ΝΟΣΟΚΟΜΕΙΑ|ΝΟΣΗΛΕΥΟΜΕΝΟΙ|ΝΟΣ|ΕΙΣΑΓΩΓΗ ΣΕ ΝΟΣΟΚΟΜΕΙΟ|ΝΟΣΗΛΕΙΑ)$/, /ΝΟΣΟΚΟΜ|ΝΟΣΗΛΕΥ|ΝΟΣΗΛΕΙΑ/],
  ['st:EY', /^(Ε Υ|ΕΥ|ΕΛΕΥΘΕΡΟΙ ΥΠΗΡΕΣΙΑΣ|ΕΛΕΥΘΕΡΟΙ ΥΠΗΡΕΣΙΑΣ Ε Υ)$/, /(^| )(Ε Υ|ΕΥ)( |$)|ΕΛΕΥΘΕΡΟΙ ΥΠΗΡ/],
  ['st:EA', /^(Ε Α|ΕΑ|ΕΛΕΥΘΕΡΟΙ ΑΣΚΗΣΕΩΝ)$/, /(^| )(Ε Α|ΕΑ)( |$)|ΕΛΕΥΘΕΡΟΙ ΑΣΚ/],
  ['st:EO', /^(Ε Ο|ΕΟ|ΕΛΕΥΘΕΡΟΙ ΟΡΘΟΣΤΑΣΙΑΣ)$/, /(^| )(Ε Ο|ΕΟ)( |$)|ΕΛΕΥΘΕΡΟΙ ΟΡΘΟΣΤ/],
  ['st:STEP', /^(ΣΤΕΠ|ΕΙΣΑΓΩΓΗ ΣΤΕΠ)$/, /(^| )ΣΤΕΠ( |$)/],
  ['st:PUN', /^(ΤΙΜΩΡΗΜΕΝΟΙ|ΤΙΜΩΡΙΕΣ|ΠΟΙΝΕΣ)$/, /ΤΙΜΩΡ|ΠΟΙΝΕΣ/],
  ['st:LEAVE', /^(ΑΔΕΙΟΥΧΟΙ|ΣΕ ΑΔΕΙΑ|ΑΔΕΙΕΣ|ΣΕ ΚΑΝΟΝΙΚΗ ΑΔΕΙΑ)$/, /ΑΔΕΙΟΥΧ|ΑΔΕΙΑ|ΑΔΕΙΕΣ/],
  ['st:SICK', /^(ΑΝΑΡΡΩΤΙΚΗ|ΑΝΑΡΡΩΤΙΚΕΣ|ΣΕ ΑΝΑΡΡΩΤΙΚΗ ΑΔΕΙΑ)$/, /ΑΝΑΡΡΩΤ/],
  ['st:ADIK', /^(ΑΓΝΟΟΥΜΕΝΟΙ|ΑΔΙΚΑΙΟΛΟΓΗΤΗ ΑΠΟΥΣΙΑ|ΛΙΠΟΤΑΚΤΕΣ)$/, /ΑΓΝΟΟΥΜ|ΑΔΙΚΑΙΟΛΟΓΗΤ|ΛΙΠΟΤΑΚΤ/],
  ['st:ABS', /^(ΑΠΟΝΤΕΣ|ΑΠΟΝΤΕΣ ΑΔΕΙΕΣ|ΑΠΟΥΣΙΕΣ)$/, /ΑΠΟΝΤ/]
];
/** The word written on the form when a new state list goes in (the STATE_WORDS recognise it again as «sure»). */
export const STATE_FILE_WORD: Record<string, string> = { 'st:APS': 'ΑΠΕΣΠΑΣΜΕΝΟΙ', 'st:NOS': 'ΝΟΣΟΚΟΜΕΙΟ', 'st:EY': 'Ε.Υ', 'st:EA': 'Ε.Α', 'st:EO': 'Ε.Ο', 'st:STEP': 'ΣΤΕΠ', 'st:PUN': 'ΤΙΜΩΡΗΜΕΝΟΙ', 'st:LEAVE': 'ΑΔΕΙΟΥΧΟΙ', 'st:SICK': 'ΑΝΑΡΡΩΤΙΚΕΣ', 'st:ADIK': 'ΑΓΝΟΟΥΜΕΝΟΙ', 'st:ABS': 'ΑΠΟΝΤΕΣ' };
const stateLabel = (v: string): string => STATE_TARGETS.find(x => x.value === v)?.label || '';
/**
 * Who is in this state on day `d`, each with the status that puts him in the list (his first one): soldiers (not cadre),
 * not those who come back by the start of the duties (as the ΑΠΟΝΤΕΣ of the ΦΡΟΥΡΑ). The status serves the columns
 * «από», «έως», «παρατηρήσεις» of a name list of the template map (cellMapLists.ts).
 */
export function stateHits(s: AppState, d: ISODate, value: string): { p: Person; st: Status }[] {
  const t = STATE_TARGETS.find(x => x.value === value); if (!t) return [];
  const pm = new Map(strengthOn(s, d).map(p => [p.id, p])); const dm = dutyMin(s.settings);
  const ok = (x: Status) => !x.pending && coversDay(x, d) && !(TYPES[x.type].away && backBy(x, d, dm));
  const pick = (x: Status) => (t.types === 'abs' ? isAway(x, s.settings.lists) && TYPES[x.type].cat !== 'out' : t.types.includes(x.type));
  // PR 2.5 (P-257): a man is in ONE list, the one of the status that shows (`top`, as the ΗΚΑΙ): when his first status is an absence only that one counts
  const by = new Map<number, Status>();
  for (const id of pm.keys()) {
    const l = statusesOn(noReprimands(s.statuses, s.settings.lists), id, d).filter(x => ok(x) && TYPES[x.type].cat !== 'out');
    const st = (l.length && isAway(l[0], s.settings.lists) ? [l[0]] : l).find(pick);
    if (st) by.set(id, st);
  }
  return [...by].map(([id, st]) => ({ p: pm.get(id)!, st })).sort((a, b) => a.p.last.localeCompare(b.p.last, 'el') || a.p.first.localeCompare(b.p.first, 'el'));
}
/** Who is in this state on day `d` (the people of `stateHits`, in the same order). */
export const stateWho = (s: AppState, d: ISODate, value: string): Person[] => stateHits(s, d, value).map(x => x.p);
/** The rows of a state block: the ones the detection saw and the ones the merged cell of the word covers (rows with nothing in them, e.g. a clean template). */
export function stateRows(g: Grid, b: SvcBlock, labelCol: number | null, end: number): number[] {
  const rs = new Set(b.rows.map(x => x.r));
  const m = labelCol != null ? g.mergeOf(b.r, labelCol) : null;
  if (m && m.r1 === b.r) for (let r = m.r1; r <= Math.min(m.r2, end - 1); r++) rs.add(r);
  return [...rs].sort((a, c) => a - c);
}
const KIND_WORDS: [string, RegExp, RegExp][] = [
  ['th', /^ΘΑΛΑΜΟΦΥΛΑΚ(ΕΣ|ΑΣ)?$/, /ΘΑΛΑΜΟΦΥΛΑΚ/], ['op', /^ΟΠΛΟΦΥΛΑΚ(ΕΣ|ΑΣ)?$/, /ΟΠΛΟΦΥΛΑΚ/], ['mg', /^(ΜΑΓΕΙΡΕΙΑ|ΜΑΓΕΙΡΟΙ)$/, /ΜΑΓΕΙΡ/], ['sk', /^(ΣΚΟΠΟΙ|ΣΚΟΠΙΕΣ)$/, /ΣΚΟΠ(ΟΣ|ΟΙ|ΙΕΣ|ΙΑ)/], ['tae', /^ΤΑΕ$/, /(^|\s)ΤΑΕ($|\s)/]
];
export interface SvcMatch { block: SvcBlock; value: string; sure: Sure | 'mine' | 'ignored'; why: string; labelKey: string }
export const svcKeyOf = (b: Pick<SvcBlock, 'key' | 'occ'>) => b.key + '#' + b.occ;
export function matchSvc(det: SvcSheet, targets: SvcTarget[], profile: ListProfile | null | undefined): SvcMatch[] {
  const out: SvcMatch[] = []; const kindSeen = new Map<string, number>();
  const labelCount = new Map<string, number>(); for (const b of det.blocks) labelCount.set(b.key, (labelCount.get(b.key) || 0) + 1);
  const taken = new Map<string, number>();
  for (const b of det.blocks) {
    const key = svcKeyOf(b); const user = profile?.posts?.[key];
    if (user != null) { out.push({ block: b, value: user, sure: user === 'ignore' ? 'ignored' : 'mine', why: '', labelKey: key }); continue; }
    const k = b.key.replace(/\s*\/\s*/g, '/'); let value = ''; let sure: Sure = 'unknown'; let why = 'Δεν ξέρω ποια υπηρεσία της εφαρμογής είναι.';
    const ly = /^(Λ\/Υ|ΛΥ|ΛΟΧΙΑΣ ΥΠΗΡΕΣΙΑΣ)$/.test(k), dy = /^(Δ\/Υ|ΔΥ|ΔΕΚΑΝΕΑΣ ΥΠΗΡΕΣΙΑΣ)$/.test(k);
    const organ = targets.find(x => x.value.startsWith('post:') && (x.value === 'post:' + (ly ? 'ly' : dy ? 'dy' : '') || nk(x.label) === k));
    if (ly || dy || organ) { if (organ) { value = organ.value; sure = 'sure'; why = ''; } }
    else {
      const exact = targets.find(x => nk(x.label).replace(/[^\p{L}\d/ ]/gu, ' ').replace(/\s+/g, ' ').trim().replace(/\s*\/\s*/g, '/') === k && !x.value.startsWith('post:'));   // the same normalisation as the key of the block (accents, brackets)
      if (exact && (labelCount.get(b.key) || 1) === 1) { value = exact.value; sure = 'sure'; why = ''; }
      else {
        const kw = KIND_WORDS.find(([, strict, loose]) => strict.test(k) || loose.test(k));
        if (kw) {
          const cands = targets.filter(x => x.kind === kw[0] && x.value.startsWith('blk:') && !x.kept);
          const i = kindSeen.get(kw[0]) || 0; kindSeen.set(kw[0], i + 1);
          const t = cands[Math.min(i, cands.length - 1)];
          if (t) {
            value = t.value;
            const same = det.blocks.filter(x => KIND_WORDS.find(([kd, st]) => kd === kw[0] && st.test(x.key.replace(/\s*\/\s*/g, '/')))).length;
            // the same word in two blocks (or two tables of the same kind in the app): it is not clear which is which, so never «sure»
            sure = kw[1].test(k) && same === 1 && cands.length === 1 ? 'sure' : 'suggest';
            why = sure === 'sure' ? '' : kw[1].test(k) ? 'Η εφαρμογή έχει ' + cands.length + ' υπηρεσίες αυτού του είδους, το αρχείο ' + same + ' μπλοκ με αυτή τη λέξη: δεν φαίνεται ποιο είναι ποιο.' : 'Η λέξη περιέχει «' + kw[0] + '» αλλά δεν είναι ακριβώς το όνομα της υπηρεσίας.';
          }
        }
      }
    }
    // a list of people in a state (ΑΠΕΣΠΑΣΜΕΝΟΙ, ΝΟΣΟΚΟΜΕΙΟ…) and not a service
    if (!value && !ly && !dy) { const sw = STATE_WORDS.find(([, strict, loose]) => strict.test(k) || loose.test(k)); if (sw) { value = sw[0]; sure = sw[1].test(k) ? 'sure' : 'suggest'; why = sure === 'sure' ? '' : 'Η λέξη μοιάζει με κατάσταση ατόμων («' + stateLabel(sw[0]) + '»), όχι με υπηρεσία. Έλεγξε αν είναι αυτή.'; } }
    // the same block of the app is not «sure» for two words of the file
    if (value) { const n = (taken.get(value) || 0) + 1; taken.set(value, n); if (n > 1 && sure === 'sure') { sure = 'suggest'; why = 'Την ίδια υπηρεσία της εφαρμογής την έδειξε ήδη άλλη λέξη του αρχείου.'; } }
    // fewer or more numbers than the app has: not enough for «sure»
    if (value && sure === 'sure') { const t = targets.find(x => x.value === value); if (t && !t.kept && t.groups.length !== b.groups.length) { sure = 'suggest'; why = 'Το αρχείο έχει ' + b.groups.length + ' νούμερα, η εφαρμογή ' + t.groups.length + '.'; } }
    out.push({ block: b, value, sure, why, labelKey: key });
  }
  return out;
}

export interface SvcPlan {
  writes: Write[]; placed: { post: string; pid: number; sheet: string; r: number; block?: string }[];
  unplaced: { post: string; label: string; who: string }[];      // the app puts a person in a post that the unit's list does not have (or that was not mapped)
  cleared: number; kept: number; warnings: string[];
}
/** The people of a block of MANY states on a day, each once, with his code for the tag (`blockRows` of listMultiRows.ts; passed in because that file imports this one). */
export type MultiWho = (s: AppState, d: ISODate, value: string) => { p: Person; code?: string }[];
export function planSvc(sh: SheetModel, det: SvcSheet, matches: SvcMatch[], targets: SvcTarget[], s: AppState, date: ISODate, posts: Post[], ours: Record<string, string> = {}, lex?: Lexicon, nameFmt?: NameFmt, fit = false, multiWho?: MultiWho): SvcPlan {
  const seatName = (p: Person) => nameOf(p, nameFmt);
  const l = lexOf(lex); const g = s.guards[date] || {}; const pm = seatMap(s); const g2 = new Grid(sh);
  const plan: SvcPlan = { writes: [], placed: [], unplaced: [], cleared: 0, kept: 0, warnings: [] };
  const rc = det.cols.rank.c, nc = det.cols.name.c;
  if (nc == null) { plan.warnings.push('Δεν βρέθηκε στήλη ονοματεπωνύμου στη λίστα: δεν γράφτηκε κανείς.'); }
  const done = new Set<string>();
  const sit = (r: number, c: number) => { const m = g2.mergeOf(r, c); return m ? { r: m.r1, c: m.c1 } : { r, c }; };
  const put = (r: number, c: number | null, value: string, role: 'rank' | 'name') => {
    if (c == null) return;
    const at = sit(r, c); const cur = txt(sh.rows[at.r]?.[at.c]); const ok = oursKey(sh.name, at.r, at.c);
    if (sh.fx.has(cellKey(at.r, at.c))) return;
    // the rank of the template («ΣΤΡ(ΤΘ)») is written again; any other text is not ours and stays
    const over = cur && cur !== ours[ok] && role === 'rank' && rankLike(l, cur) ? cur : undefined;
    plan.writes.push({ sheet: sh.name, r: at.r, c: at.c, value, ...(over ? { over } : {}) });
  };
  const assigned = new Set<string>();
  assignPosts({ sh, s, plan, ours, fit, hoursCol: det.cols.hours, rc, nc, done, assigned, g, pm, sit, put, seatName }, matches, targets);
  // state blocks: everybody in that state on the day, from top to bottom. A row with your own text or a formula in the name is skipped (the next person takes the next row);
  // those who do not fit are reported, rows are never added to your file
  for (const m of matches) {
    const many = readMultiBlock(m.value);   // PG.1: 2+ states; without `multiWho` such a block is left as it is
    if (many ? !multiWho || !many.states.every(v => STATE_TARGETS.some(x => x.value === v)) : !m.value.startsWith(ST) || !STATE_TARGETS.some(x => x.value === m.value)) continue;
    const b = m.block; const rows = many && multiWho ? multiWho(s, date, m.value) : stateWho(s, date, m.value).map(p => ({ p, code: undefined as string | undefined })); const who = rows.map(x => x.p); let i = 0;
    for (const r of stateRows(g2, b, det.cols.label.c, det.end)) {
      if (done.has(r + '')) continue; done.add(r + '');
      const own = nc != null ? (() => { const at = sit(r, nc); const cur = txt(sh.rows[at.r]?.[at.c]); return sh.fx.has(cellKey(at.r, at.c)) || (!!cur && cur !== ours[oursKey(sh.name, at.r, at.c)]); })() : true;
      if (own) { plan.kept++; continue; }
      const p = who[i++];
      if (p) { put(r, rc, rankTxt(p), 'rank'); put(r, nc, seatName(p) + (many?.tag && rows[i - 1].code ? ' (' + rows[i - 1].code + ')' : ''), 'name'); plan.placed.push({ post: m.value, pid: p.id, sheet: sh.name, r, block: b.label }); }
      else for (const c of [rc, nc]) {
        if (c == null) continue; const at = sit(r, c); const cur = txt(sh.rows[at.r]?.[at.c]);
        if (cur && cur === ours[oursKey(sh.name, at.r, at.c)]) { plan.writes.push({ sheet: sh.name, r: at.r, c: at.c, value: null }); plan.cleared++; } else if (cur) plan.kept++;
      }
    }
    for (; i < who.length; i++) plan.unplaced.push({ post: m.value, label: b.label, who: seatName(who[i]) });
  }
  // people of the app in posts that no block took
  for (const k of Object.keys(g)) {
    if (assigned.has(k) || !posts.some(x => x.k === k)) continue; const p = pm.get(g[k]); if (!p) continue;   // inactive service: no place, no warning
    if (plan.unplaced.some(x => x.post === k)) continue;
    const post = posts.find(x => x.k === k); plan.unplaced.push({ post: k, label: post?.label || k, who: seatName(p) });
  }
  for (const u of plan.unplaced) if (u.post.startsWith(ST) || readMultiBlock(u.post)) plan.warnings.push('Στη λίστα «' + u.label + '» δεν υπάρχει γραμμή για τον/την ' + u.who + ' (δεν προστίθενται γραμμές στο αρχείο σου): δεν γράφτηκε.'); else plan.warnings.push('Η θέση «' + u.label + '» (' + u.who + ') δεν γράφτηκε: δεν υπάρχει στη λίστα της μονάδας, δεν αντιστοιχίστηκε ή το κελί έχει δικό σου κείμενο.');
  return plan;
}
