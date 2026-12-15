// biome-ignore-all format: dense table-style code, kept line for line as in main (reformatted it breaks the size limits of rule 6; a later PR splits it)
// The weapons file of ANOTHER unit (templates of other units, phase 5): the read of its sheets, columns and place words.
// Purpose: `readWeaponBook` (sheets -> raw items, with the role of each sheet and column), `placeParts` (a numbered seat or a
//   word), the roles and labels, the category helpers (`catOptions`, `catRef`, `typeCat`, `titleCat`, `primaryCats`).
//   The resolve of the items is in weaponUnitResolve.ts, the plan and the screen model in weaponUnitPlan.ts.
// The unit has its own book: a sheet per weapon type (or a named list), lists that come from another sheet with formulas, place
//   words of its own (Α.Ο, Φ.Γ, ΚΙΒΩΤΙΟ 52…), «_» in the name = not charged, barrels of the machine guns. Rules:
//   - READ ONLY: there is no write path to a weapons sheet (not even of our own file), so the file of the unit never changes from here
//   - nothing is «sure» without a reason: a category, a place word and a holder that are not known are NOT guessed; the row waits for an answer and does not go in
//   - the first weapon of a person / cadre in a primary-weapon category becomes Person.weapon/wtype/rack/wpos (only if they are empty); the rest,
//     the not-charged ones and the other holders become assets[]
//   - what exists already (the same weaponKey) never changes: it is reported as the same or as a conflict; nothing is deleted and nothing is
//     made without a preview and a confirmation
// Does NOT: write anything or show anything (renderer/features/weapon-map does).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (src/shared/weaponUnit.ts, #373); split in three files for the size limit of rule 6.
// Covering test: test/weapon-unit.test.ts.
import { normGreek } from '../lib/text';
import { valueText } from './sheetModel';
import { buildLexicon, normText, phraseKey, type Lexicon } from './lexicon';
import { detectSheet, type ListRegion } from './shape';
import { toModel, type State, type Opt } from './rosterUnit';
import { PLACE_MEANS } from '../assets/assets';
import { normRack, normPos } from '../weapons/weaponKeys';
import { listOf } from '../people/ranks';
import { profilesOf, type TplProfile, type WeaponProfile, type WeaponSheetRole } from '../model/tplStore';
import type { AssetCat, AssetCfg, PlaceWord } from '../model/assets';
import type { Settings } from '../model/settings';
import type { CellValue, RawSheet } from './roster';

export const WEAPON_PROFILE_ID = 'weapons-1';
export const weaponProfileOf = (settings: Pick<Settings, 'tplProfiles'> | undefined): TplProfile | null => profilesOf(settings).find(p => p.kind === 'weapons') ?? null;
export const emptyWpn = (): WeaponProfile => ({ roles: {}, cats: {}, cols: {}, ignore: [], types: {}, places: {}, holders: {} });

export type WRole = 'aa' | 'rank' | 'name' | 'first' | 'type' | 'no' | 'place' | 'pos' | 'room' | 'barrel' | 'spare' | 'note';
export const WROLES: WRole[] = ['aa', 'rank', 'name', 'first', 'type', 'no', 'place', 'pos', 'room', 'barrel', 'spare', 'note'];
export const WROLE_LABEL: Record<WRole, string> = {
  aa: 'Α/Α', rank: 'Βαθμός κατόχου', name: 'Ονοματεπώνυμο κατόχου', first: 'Όνομα κατόχου (όταν το επώνυμο είναι σε άλλη στήλη)', type: 'Τύπος όπλου', no: 'Αριθμός όπλου', place: 'Θέση (οπλοβαστός, κιβώτιο, Α.Ο…)', pos: 'Θέση μέσα στον οπλοβαστό (όταν ο οπλοβαστός είναι σε άλλη στήλη)', room: 'Θάλαμος κατόχου (ξεχωρίζει όσους έχουν το ίδιο όνομα)',
  barrel: 'Αριθμός κάνης (πεδίο της κατηγορίας)', spare: 'Αριθμός εφεδρικής κάνης (πεδίο της κατηγορίας)', note: 'Παρατηρήσεις (σημείωση της εγγραφής)'
};
const CONCEPT_ROLE: Record<string, WRole> = { 'person:aa': 'aa', 'person:rank': 'rank', 'person:name': 'name', 'person:last': 'name', 'person:first': 'first', 'weapon:type': 'type', 'weapon:number': 'no', 'weapon:slot': 'place', 'weapon:barrel': 'barrel', 'weapon:spareBarrel': 'spare', 'person:remarks': 'note' };
export const SHEET_ROLE_OPTS: { value: WeaponSheetRole; label: string }[] = [
  { value: 'items', label: 'Λίστα οπλισμού (από εδώ διαβάζει)' }, { value: 'derived', label: 'Βγαίνει από άλλο φύλλο με τύπους (δεν πειράζεται)' }, { value: 'skip', label: 'Άλλο φύλλο (δεν πειράζεται)' }
];

export const txt = (v: CellValue | undefined): string => valueText(v as never);
const headKey = (t: string) => phraseKey(t);
const DIGIT = /\d/;
// «_», dashes, dots, empty = not charged / no value
export const blankWord = (t: string) => /^[\s_\-–—.·*]*$/.test(t);
export const STATUS_WORD = new Set(['ΑΧΡΕΩΤΟ', 'ΧΡΕΩΜΕΝΟ', 'ΧΡΕΩΜΕΝΑ', 'ΑΧΡΕΩΤΑ', 'ΧΡΕΩΣΗ']);
export const toks = (s: unknown): string[] => normGreek(s).replace(/[^Α-ΩA-Z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
export const setKey = (t: string[]) => [...t].sort().join(' ');
export const lc = (s: string) => normGreek(s).replace(/\s+/g, '');

// Last name and first name in two columns (ΕΠΩΝΥΜΟ, ΟΝΟΜΑ): joined, else the holder was one word and never matched (check P2, 25/11)
const fullName = (name: string, first: string): string => { const f = first.trim(); if (!f || blankWord(f) || blankWord(name)) return name; const have = new Set(toks(name)); return toks(f).every(t => have.has(t)) ? name : (name.trim() + ' ' + f).trim(); };
// ------------------------------------------------------------------ place: a numbered seat or a word
export function placeParts(text: string): { seat?: { rack: string; wpos: string }; word?: string; extra?: string } {
  const t = text.replace(/\s+/g, ' ').trim(); if (!t || blankWord(t)) return {};
  if (/^\d+([/\-.]\d+)*$/.test(t)) return { seat: { rack: '', wpos: t } };
  const par = /^(\d+([/\-.]\d+)*)\s*\(.*\)$/.exec(t);   // «2 (2η ΙΛΗ)»: the seat with a comment of the unit; the comment stays in the note
  if (par) return { seat: { rack: '', wpos: par[1] }, extra: t };
  const m = /^([Α-ΩA-Za-zα-ω]{1,2})\s*[-.]?\s*(\d[\d/-]*)$/.exec(t);
  if (m) return { seat: { rack: normRack(m[1]), wpos: normPos(m[2]) } };
  return { word: t };
}
// the word without the number after it: «ΚΙΒΩΤΙΟ 52» -> «ΚΙΒΩΤΙΟ»
export const placeKey = (t: string) => phraseKey(t).replace(/\s+\d[\d\s/]*$/, '').trim();
export const MEANS_HINT: [RegExp, PlaceWord['means']][] = [[/ΟΠΛΟΒ/, 'rack'], [/ΚΙΒΩΤ/, 'box'], [/ΑΔΕΙΑ|ΑΠΟΣΠΑΣ/, 'leave'], [/ΑΠΟΘΗΚ/, 'store'], [/ΦΡΟΥΡ|^Φ /, 'guard']];
export const MEANS_SET = new Set(PLACE_MEANS.map(x => x[0]));
export const meansLabel = (m: string) => PLACE_MEANS.find(x => x[0] === m)?.[1] || m;

// ------------------------------------------------------------------ the sheets: what was read
export interface RawItem { sheet: string; r: number; no: string; type: string; rank: string; name: string; place: string; pos: string; room: string; note: string; barrel: string; spare: string }
export interface WColView { key: string; text: string; role: WRole | null; state: State; why: string; sheets: number }
export interface WSheetView { name: string; role: WeaponSheetRole; auto: boolean; items: number; rows: number; formulas: number; title: string; cat: string; catState: State; catWhy: string; hint: string }
export interface WeaponRead { sheets: WSheetView[]; cols: WColView[]; items: RawItem[]; skippedRows: number; formulaRows: number; warnings: string[] }
interface Rg { sheet: string; reg: ListRegion; byRole: Partial<Record<WRole, number>>; formulaRatio: number; title: string }

function titleOf(sheet: RawSheet, reg: ListRegion): string {
  const out: string[] = [];
  for (let r = Math.max(0, reg.headerRows[0] - 8); r < reg.headerRows[0]; r++) for (const v of sheet.rows[r] || []) { const t = txt(v); if (t.length > 3 && !out.includes(t)) out.push(t); }
  return out.slice(-2).join(' · ');
}

export function readWeaponBook(sheets: RawSheet[], o: { prof: WeaponProfile; lex?: Lexicon }): WeaponRead {
  const lex = o.lex || buildLexicon(); const prof = o.prof;
  const out: WeaponRead = { sheets: [], cols: [], items: [], skippedRows: 0, formulaRows: 0, warnings: [] };
  const ign = new Set(prof.ignore.map(headKey)); const mine = new Map<string, WRole>(); for (const [role, h] of Object.entries(prof.cols)) mine.set(headKey(h), role as WRole);
  const colSeen = new Map<string, WColView>();
  for (const sh of sheets) {
    let regs: Rg[] = [];
    try {
      const shape = detectSheet(toModel(sh), { lexicon: lex });
      for (const reg of shape.regions) {
        if (reg.type !== 'list' || reg.subkind !== 'weapons') continue;
        const byRole: Partial<Record<WRole, number>> = {};
        const colViews: WColView[] = [];
        for (const c of reg.cols) {
          const hk = headKey(c.leaf || c.text); if (!hk) continue;
          let role: WRole | null = null; let state: State = 'unknown'; let why = '';
          if (mine.has(hk)) { role = mine.get(hk)!; state = 'mine'; }
          else if (ign.has(hk)) state = 'ignored';
          else if (c.match.concept && c.match.confidence !== 'unknown' && CONCEPT_ROLE[c.match.concept]) { role = CONCEPT_ROLE[c.match.concept]; state = c.match.confidence === 'sure' ? 'sure' : 'suggest'; }
          // P-048: ΟΠΛΟΒΑΣΤΟΣ and ΘΕΣΗ are two columns: the second «Θέση» is the seat inside the rack (fields «Οπλοβαστός» / «Θέση οπλοβαστού»)
          if (role === 'place' && 'place' in byRole && !('pos' in byRole) && state !== 'mine') { role = 'pos'; state = 'suggest'; why = 'δεύτερη στήλη θέσης: η θέση μέσα στον οπλοβαστό'; }
          if (role && role in byRole) { role = null; state = 'unknown'; why = 'ο ρόλος υπάρχει ήδη σε άλλη στήλη'; }
          if (role) byRole[role] = c.c;
          colViews.push({ key: hk, text: c.leaf || c.text, role, state, why, sheets: 1 });
        }
        if (byRole.no == null) continue;
        const fx = sh.fx || new Set<string>(); let cells = 0, f = 0;
        for (let r = reg.headerRows[1] + 1; r <= reg.r2; r++) for (let c = reg.c1; c <= reg.c2; c++) if (txt((sh.rows[r] || [])[c]) !== '') { cells++; if (fx.has(r + ':' + c)) f++; }
        regs.push({ sheet: sh.name, reg, byRole, formulaRatio: cells ? f / cells : 0, title: titleOf(sh, reg) });
        for (const v of colViews) { const x = colSeen.get(v.key); if (!x) colSeen.set(v.key, v); else { x.sheets++; if (v.state === 'sure' && x.state !== 'mine') Object.assign(x, { role: v.role, state: v.state }); } }
      }
    } catch (e) { out.warnings.push('Το φύλλο «' + sh.name + '» δεν διαβάστηκε: ' + (e instanceof Error ? e.message : String(e))); regs = []; }
    const given = prof.roles[sh.name];
    const derivedAuto = regs.length > 0 && (regs.every(x => x.formulaRatio >= 0.5) || (/ΑΠΟΝΤ|ΠΑΡΟΝΤ/.test(normText(sh.name)) && (sh.fx?.size || 0) > 20));   // lists of absent / present that come from the named list
    const role: WeaponSheetRole = given || (!regs.length ? 'skip' : derivedAuto ? 'derived' : 'items');
    const fxN = sh.fx?.size || 0;
    const view: WSheetView = { name: sh.name, role, auto: !given, items: 0, rows: sh.rows.length, formulas: fxN, title: regs[0]?.title || '', cat: '', catState: 'unknown', catWhy: '',
      hint: !regs.length ? 'δεν βρέθηκε πίνακας οπλισμού' : derivedAuto ? 'τα κελιά του είναι τύποι που βγαίνουν από άλλο φύλλο' : fxN > 3 ? 'έχει και στήλες με τύπους· δεν πειράζονται' : '' };
    out.sheets.push(view);
    if (role !== 'items') continue;
    const sorted = [...regs].sort((a, b) => a.reg.headerRows[0] - b.reg.headerRows[0]);
    for (const [i, g] of sorted.entries()) {
      const next = sorted[i + 1]?.reg.headerRows[0] ?? sh.rows.length; const fx = sh.fx || new Set<string>();
      const cell = (r: number, role: WRole) => (g.byRole[role] == null ? '' : txt((sh.rows[r] || [])[g.byRole[role]!]));
      let blankRun = 0;
      for (let r = g.reg.headerRows[1] + 1; r < next; r++) {
        const no = cell(r, 'no');
        if (no === '') { if (++blankRun >= 12 && r > g.reg.r2) break; continue; }
        blankRun = 0;
        if (g.byRole.no != null && fx.has(r + ':' + g.byRole.no)) { out.formulaRows++; continue; }
        if (!DIGIT.test(no)) { out.skippedRows++; continue; }
        out.items.push({ sheet: sh.name, r, no, type: cell(r, 'type'), rank: cell(r, 'rank'), name: fullName(cell(r, 'name'), cell(r, 'first')), place: cell(r, 'place'), pos: cell(r, 'pos'), room: cell(r, 'room'), note: cell(r, 'note'), barrel: cell(r, 'barrel'), spare: cell(r, 'spare') });
        view.items++;
      }
    }
  }
  out.cols = [...colSeen.values()];
  return out;
}

// ------------------------------------------------------------------ categories and types
export const catOptions = (cfg: AssetCfg): Opt[] => cfg.cats.map(c => ({ value: c.id, label: c.name, group: c.kind === 'weapon' ? 'Όπλα' : c.kind === 'material' ? 'Υλικό' : 'Οχήματα' }));
export const catRef = (cfg: AssetCfg, ref: string): AssetCat | undefined => {
  if (!ref) return undefined;
  const hit = cfg.cats.find(c => c.id === ref); if (hit) return hit;
  return ref.startsWith('new:') ? cfg.cats.find(c => normGreek(c.name) === normGreek(ref.slice(4))) : undefined;
};
export const typeCat = (cfg: AssetCfg, type: string): AssetCat | undefined => { const t = lc(type); return t ? cfg.cats.find(c => c.kind !== 'vehicle' && c.types.some(x => lc(x) === t)) : undefined; };
// the root word of the name of a category (ΤΥΦΕΚ…) that shows in the title of the sheet («ΚΑΤΑΣΤΑΣΗ ΤΥΦΕΚΙΩΝ»)
export function titleCat(cfg: AssetCfg, text: string): AssetCat | undefined {
  const t = normGreek(text); const hits = cfg.cats.filter(c => c.kind !== 'vehicle').filter(c => { const s = normGreek(c.name).replace(/[^Α-Ω]/g, '').slice(0, 5); return s.length >= 5 && t.includes(s); });
  return hits.length === 1 ? hits[0] : undefined;
}
export const primaryCats = (cfg: AssetCfg, settings: Pick<Settings, 'lists'>): Set<string> => {
  const types = new Set(listOf(settings.lists, 'weaponTypes').map(lc));
  return new Set(cfg.cats.filter(c => c.kind === 'weapon' && (c.id === 'tyfekia' || c.id === 'pistolia' || c.types.some(t => types.has(lc(t))))).map(c => c.id));
};
