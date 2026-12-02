// biome-ignore-all format: dense table-style code, kept line for line as in main (reformatted it breaks the size limits of rule 6; a later PR splits it)
// The roster of ANOTHER unit (templates of other units, phase 4): reading the master list, the roles of its columns,
//   and the words the file uses for ΙΛΗ and ΚΑΤΑΣΤΑΣΗ.
// Purpose: `readOwnRoster` (the master sheet -> people), `resolveCols` (which column is what), `guessSub` / `guessStatus`,
//   `lexOf`, the roles and their labels, `rosterProfileOf`. The screen model, the trial and the preview notes are in rosterUnitModel.ts.
// The unit has its own file: one master list with cadre and soldiers together, a rank with the weapon in brackets, ΙΛΗ with its
//   own codes, ΚΑΤΑΣΤΑΣΗ with its own words, numbered places without a name.
//   - the file the app works with today (parseRoster, roster.ts) does not change at all: this code runs only when `b.own`
//   - nothing is «sure» without a reason: a column, rank, status word or ΙΛΗ value that is not known is NOT guessed (a proposal or «Δεν το ξέρω»)
//   - ΚΑΤΑΣΤΑΣΗ is read as information (shown in the preview); it makes no statuses with dates
//   - cadre (and ranks we do not know) do NOT go in with the soldiers; their count shows in the preview
// Does NOT: write anything (rosterUnitWrite.ts does) or show anything (renderer/features/roster-map).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (src/shared/rosterUnit.ts, #372); split in two files for the size limit of rule 6.
// Covering test: test/roster-unit.test.ts.
import { normGreek } from '../lib/text';
import { valueText, type SheetModel } from './sheetModel';
import { buildLexicon, normText, phraseKey, type Lexicon } from './lexicon';
import { detectSheet, type ListRegion } from './shape';
import { readRoster, type RosterAsk, type RosterPerson, type RosterRead } from './rosterRead';
import { withOrigin, listRows } from '../people/ranks';
import { personKey } from '../people/personKey';
import type { ImportRow } from '../model/importRow';
import { isUnit } from '../model/mode';
import { essoPersonTxt } from '../esso/esso';
import { colLetter } from './sheetModel';
import type { Person } from '../model/person';
import type { Settings } from '../model/settings';
import type { CellValue, RawSheet } from './roster';
import { profilesOf, type RosterProfile, type RosterRole, type TplProfile } from '../model/tplStore';

export const ROSTER_PROFILE_ID = 'roster-1';
export const rosterProfileOf = (settings: Pick<Settings, 'tplProfiles'> | undefined): TplProfile | null => profilesOf(settings).find(p => p.kind === 'roster') ?? null;
export const emptyRos = (sheet = ''): RosterProfile => ({ sheet, cols: {}, ignore: [], roles: {}, refill: [], status: {}, subs: {}, ranks: {} });

// The roles of the columns: the fields of the app's Προσωπικό that the file may have
export type Role = 'aa' | 'rank' | 'spec' | 'name' | 'last' | 'first' | 'father' | 'asm' | 'sub' | 'status' | 'remarks' | 'phone' | 'room' | 'essos' | 'si';
export const ROLES: Role[] = ['aa', 'rank', 'spec', 'name', 'last', 'first', 'father', 'asm', 'sub', 'status', 'remarks', 'phone', 'room', 'essos', 'si'];
export const ROLE_LABEL: Record<Role, string> = {
  aa: 'Α/Α', rank: 'Βαθμός (με το όπλο σε παρένθεση)', spec: 'Ο/Σ (όπλο ή ειδικότητα)', name: 'Ονοματεπώνυμο (σε ένα κελί)', last: 'Επώνυμο', first: 'Όνομα', father: 'Πατρώνυμο', asm: 'ΑΣΜ / ΑΜ',
  sub: 'ΙΛΗ / ΛΟΧΟΣ (Λόχος / Ίλα της εφαρμογής)', status: 'ΚΑΤΑΣΤΑΣΗ (πληροφορία)', remarks: 'ΠΑΡΑΤΗΡΗΣΕΙΣ (ρόλος)', phone: 'Τηλέφωνο', room: 'Θάλαμος', essos: 'ΕΣΣΟ', si: 'Σ.Ι.'
};
// Which role is read and where it is written back (`b.cols` of the binding): the status is never written to the master list
export const BCOL: Partial<Record<Role, string>> = { aa: 'aa', rank: 'rank', spec: 'spec', name: 'name', last: 'last', first: 'first', father: 'father', asm: 'asm', sub: 'sub', remarks: 'remarks', phone: 'phone', room: 'room', essos: 'essos', si: 'si' };
export const SHEET_ROLES: { value: SheetRole; label: string }[] = [
  { value: 'master', label: 'Κύριος κατάλογος (από εδώ διαβάζει)' }, { value: 'abs', label: 'Λίστα απόντων (βγαίνει από τον κατάλογο)' }, { value: 'pres', label: 'Λίστα παρόντων (βγαίνει από τον κατάλογο)' },
  { value: 'summary', label: 'Σύνοψη / σύνολα (δεν πειράζεται)' }, { value: 'skip', label: 'Άλλο φύλλο (δεν πειράζεται)' }
];
export type SheetRole = 'master' | RosterRole;

// ------------------------------------------------------------------ the app's sheet as a model of the engine
export function toModel(s: RawSheet, blank: number[] = [], from = 0): SheetModel {
  const rows = blank.length ? s.rows.map((row, r) => (r <= from || !row ? row : row.map((v, c) => (blank.includes(c) ? null : v)))) : s.rows;
  return { name: s.name, state: 'visible', rows, fx: s.fx || new Set<string>(), formulas: new Map<string, string>(), merges: [], validations: [] };
}
const txt = (v: CellValue): string => valueText(v as never);

// ------------------------------------------------------------------ ranks: what is a soldier of the app
const APP_RANK: Record<string, string> = { ΣΤΡΑΤΙΩΤΗΣ: 'ΣΤΡ', ΥΠΟΔΕΚΑΝΕΑΣ: 'ΥΔΝΕΑΣ', ΔΕΚΑΝΕΑΣ: 'ΔΝΕΑΣ', ΛΟΧΙΑΣ: 'ΛΧΙΑΣ', ΔΕΑ: 'ΔΕΑ' };
const BRACKET = /\(([^)]*)\)/g;
export const baseRank = (rank: string) => rank.replace(BRACKET, ' ').replace(/\s+/g, ' ').trim();
export const armOf = (rank: string): string => { const m = /\(([^)]*)\)\s*$/.exec(rank); return m ? normGreek(m[1]).replace(/[\s.]/g, '') : ''; };

// ------------------------------------------------------------------ words: ΚΑΤΑΣΤΑΣΗ and ΙΛΗ
export type State = 'sure' | 'suggest' | 'unknown' | 'mine' | 'ignored';
export interface WordView { key: string; text: string; n: number; state: State; value: string; suggest?: string; suggestText?: string; why: string }
export interface Opt { value: string; label: string; group: string }
export interface ColView { c: number; ref: string; text: string; role: Role | null; state: State; value: string; why: string }
export interface AskView { key: string; rank: string; n: number; value: '' | 'cadre' | 'soldier'; proposal?: 'cadre' | 'soldier'; why: string }
export interface SheetView { name: string; role: SheetRole; auto: boolean; people: number; rows: number; formulas: number; hint: string }

export const statusLabel = (lex: Lexicon, v: string) => (v === 'present' ? 'Παρών' : v === 'ignore' ? 'Δεν το διαβάζω' : v.startsWith('own:') ? v.slice(4) : lex.label(v) || v);
export function statusOptions(lex: Lexicon): Opt[] {
  const out: Opt[] = [{ value: 'present', label: 'Παρών', group: 'Παρών' }];
  for (const c of lex.concepts.values()) if (c.kind === 'status' && c.id !== 'status:ΠΑΡΩΝ') out.push({ value: c.id, label: c.label, group: 'Κατάσταση της εφαρμογής' });
  out.push({ value: 'ignore', label: 'Δεν το διαβάζω (το αφήνω όπως είναι)', group: 'Αγνόησε' });
  return out;
}
export const subNames = (settings: Settings): string[] => listRows(settings.lists, 'subUnits').filter(r => !r.hidden).map(r => r.name);
export function subOptions(settings: Settings): Opt[] {
  return [...subNames(settings).map(n => ({ value: n, label: n, group: 'Λόχος / Ίλα της εφαρμογής' })), { value: 'ignore', label: 'Καμία (το αφήνω όπως είναι)', group: 'Αγνόησε' }];
}
// ΙΛΗ value -> Λόχος/Ίλα: the same text as a list item = sure; exactly one item that holds the value as a whole word = proposal; else unknown
export function guessSub(text: string, names: string[]): { value: string; state: State; why: string } {
  const k = phraseKey(text); if (!k) return { value: '', state: 'unknown', why: 'κενό' };
  const eq = names.filter(n => phraseKey(n) === k); if (eq.length === 1) return { value: eq[0], state: 'sure', why: 'ίδιο όνομα με της λίστας' };
  const has = names.filter(n => phraseKey(n).split(' ').includes(k)); if (has.length === 1) return { value: has[0], state: 'suggest', why: 'περιέχεται στο όνομα «' + has[0] + '»' };
  return { value: '', state: 'unknown', why: names.length ? 'δεν μοιάζει με κάποιον Λόχο / Ίλα της λίστας' : 'δεν υπάρχουν Λόχοι / Ίλες στη λίστα' };
}
export function guessStatus(text: string, lex: Lexicon): { value: string; state: State; why: string } {
  const m = lex.match(text, { kinds: ['status'] });
  if (m.confidence === 'unknown' || !m.concept) return { value: '', state: 'unknown', why: 'άγνωστη λέξη' };
  const v = m.concept === 'status:ΠΑΡΩΝ' ? 'present' : m.concept;
  return { value: v, state: m.confidence === 'sure' ? 'sure' : 'suggest', why: lex.label(m.concept) || '' };
}

// ------------------------------------------------------------------ the result of the read
export interface WordStat { key: string; text: string; n: number }
export interface OwnPerson { p: RosterPerson; last: string; first: string; father: string; rank: string; spec: string; kind: 'cadre' | 'soldier' | 'ask'; r: number; sub: string; status: string; row?: ImportRow }
export interface OwnRead {
  found: boolean; sheet: string; header: number; first: number; cols: Record<string, number>; heads: Record<string, string>;
  persons: OwnPerson[]; rows: ImportRow[];
  counts: { people: number; cadre: number; soldier: number; ask: number; vacant: number; noName: number; nonSoldierNoRank: number };
  asks: RosterAsk[]; statusWords: WordStat[]; subWords: WordStat[]; unmappedSub: number; sureCols: string[]; suggestCols: string[];
  warnings: string[]; skipped: string[]; stoppedAt?: string; scanned: number;
}
export interface ReadIn { settings: Settings; people: Person[]; ros: RosterProfile; lex?: Lexicon; assume?: 'cadre' | 'soldier' }

export const lexOf = (settings: Settings, profile?: TplProfile | null): Lexicon => buildLexicon({ lists: settings.lists, ...(profile ? { learned: {} } : {}) });

// the columns of the table header (all of them, also the ones we do not know)
function headerCols(m: SheetModel, reg: ListRegion): { c: number; text: string; concept: string | null; confidence: string }[] {
  const out: { c: number; text: string; concept: string | null; confidence: string }[] = [];
  const seen = new Set<number>();
  for (const c of reg.cols) { if (seen.has(c.c)) continue; seen.add(c.c); out.push({ c: c.c, text: c.leaf || c.text, concept: c.match.concept, confidence: c.match.confidence }); }
  return out.sort((a, b) => a.c - b.c);
}
const headKey = (t: string) => phraseKey(t);

// The list region to read: the first one (from the top) that has a column of names
function pickRegion(m: SheetModel, lex: Lexicon): { reg: ListRegion; shape: ReturnType<typeof detectSheet> } | null {
  const shape = detectSheet(m, { lexicon: lex });
  const hasName = (l: ListRegion) => l.cols.some(c => c.match.confidence !== 'unknown' && /^person:(name|last)$/.test(c.match.concept || ''));
  const reg = shape.regions.filter((x): x is ListRegion => x.type === 'list' && hasName(x)).sort((a, b) => a.headerRows[0] - b.headerRows[0])[0];
  return reg ? { reg, shape } : null;
}
interface Resolved { reg: ListRegion; shape: ReturnType<typeof detectSheet>; cols: ColView[]; byRole: Record<string, number>; ignored: number[] }
export function resolveCols(sheet: RawSheet, ros: RosterProfile, lex: Lexicon): Resolved | null {
  const m = toModel(sheet); const pr = pickRegion(m, lex); if (!pr) return null;
  const hc = headerCols(m, pr.reg); const ign = new Set(ros.ignore.map(headKey));
  const mine = new Map<string, Role>(); for (const [role, h] of Object.entries(ros.cols)) mine.set(headKey(h), role as Role);
  const cols: ColView[] = []; const byRole: Record<string, number> = {}; const ignored: number[] = [];
  for (const h of hc) {
    const hk = headKey(h.text); let role: Role | null = null; let state: State = 'unknown'; let why = '';
    if (mine.has(hk)) { role = mine.get(hk)!; state = 'mine'; }
    else if (ign.has(hk)) { state = 'ignored'; ignored.push(h.c); }
    else {
      const k = (h.concept || '').replace(/^person:/, '') as Role;
      if (h.concept && h.confidence !== 'unknown' && (ROLES as string[]).includes(k)) {
        role = k; state = h.confidence === 'sure' ? 'sure' : 'suggest';
        // in the app the remarks are the person's role (ΘΑΛΑΜΑΡΧΗΣ…): in the file of another unit they may be free text, so only a proposal
        if (k === 'remarks') { state = 'suggest'; why = 'στην εφαρμογή οι παρατηρήσεις είναι ο ρόλος του ατόμου (ΘΑΛΑΜΑΡΧΗΣ…)· είναι έτσι και εδώ;'; }
        else if (k === 'name' && !ros.order && !/ΕΠΩΝΥΜ.*ΟΝΟΜΑ|ΟΝΟΜΑ.*ΕΠΩΝΥΜ/.test(normText(h.text))) { state = 'suggest'; why = 'δεν φαίνεται ποιο είναι πρώτο, επώνυμο ή όνομα'; }
      }
    }
    // two columns with the same role: the first is kept, the other stays «Δεν τη διαβάζω»
    if (role && role in byRole) { role = null; state = 'unknown'; why = 'ο ρόλος υπάρχει ήδη σε άλλη στήλη'; }
    if (role) byRole[role] = h.c;
    cols.push({ c: h.c, ref: colLetter(h.c), text: h.text, role, state, value: role || '', why });
  }
  return { reg: pr.reg, shape: pr.shape, cols, byRole, ignored };
}

const splitName = (name: string, order: 'last-first' | 'first-last' | undefined): { last: string; first: string; father: string } | null => {
  const w = name.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (!order || w.length < 2) return null;
  if (w.length === 2) return order === 'last-first' ? { last: w[0], first: w[1], father: '' } : { first: w[0], last: w[1], father: '' };
  if (w.length === 3 && order === 'last-first') return { last: w[0], first: w[1], father: w[2] };
  return null;   // a surname or first name with many words: not guessed
};

// The master list -> people
export function readOwnRoster(sheet: RawSheet, o: ReadIn): OwnRead {
  const lex = o.lex || lexOf(o.settings); const ros = o.ros;
  const out: OwnRead = { found: false, sheet: sheet.name, header: -1, first: -1, cols: {}, heads: {}, persons: [], rows: [], counts: { people: 0, cadre: 0, soldier: 0, ask: 0, vacant: 0, noName: 0, nonSoldierNoRank: 0 }, asks: [], statusWords: [], subWords: [], unmappedSub: 0, sureCols: [], suggestCols: [], warnings: [], skipped: [], scanned: sheet.rows.length };
  const rc = resolveCols(sheet, ros, lex);
  if (!rc) { out.warnings.push('Δεν βρέθηκε πίνακας με ονόματα στο φύλλο «' + sheet.name + '».'); return out; }
  out.found = true; out.header = rc.reg.headerRows[1]; out.first = rc.reg.headerRows[1] + 1;
  for (const c of rc.cols) if (c.role) { out.cols[c.role] = c.c; out.heads[c.role] = c.text; (c.state === 'sure' || c.state === 'mine' ? out.sureCols : out.suggestCols).push(c.role); }
  // only the columns with a role go to the engine: the others (and the ones the user ignored) change nothing
  const use = new Set(Object.values(out.cols)); const drop = rc.cols.filter(c => !use.has(c.c)).map(c => c.c);
  const model = toModel(sheet, drop, out.header);
  const answers: Record<string, 'cadre' | 'soldier'> = {}; for (const [k, v] of Object.entries(ros.ranks)) answers[k] = v;
  const colsForRead: Record<string, number> = {}; for (const [r, c] of Object.entries(out.cols)) colsForRead[r === 'sub' || r === 'status' ? 'person:' + r : r] = c;
  let rr: RosterRead;
  try { rr = readRoster(model, { lexicon: lex, shape: rc.shape, cols: colsForRead, answers, ...(o.assume ? { assume: o.assume } : {}) }); } catch (e) { out.warnings.push('Η ανάγνωση του φύλλου «' + sheet.name + '» δεν πέτυχε: ' + (e instanceof Error ? e.message : String(e))); out.found = false; return out; }
  // the rank is asked without the weapon in brackets: «ΔΝΕΑΣ (ΜΧ)» and «ΔΝΕΑΣ (ΤΘ)» are one question
  const askKey = (rank: string) => phraseKey(baseRank(rank));
  for (const p of rr.people) if (p.kind === 'ask' && ros.ranks[askKey(p.rank)]) p.kind = ros.ranks[askKey(p.rank)];
  const grouped = new Map<string, RosterAsk>();
  for (const a of rr.ask) { const rows = a.rows.filter(r => rr.people.find(p => p.r === r)?.kind === 'ask'); if (!rows.length) continue; const k = askKey(a.rank) || '·'; const g = grouped.get(k); if (g) g.rows.push(...rows); else grouped.set(k, { ...a, rank: baseRank(a.rank), rows: [...rows] }); }
  out.counts.vacant = rr.vacant; out.asks = [...grouped.values()]; out.skipped = rr.skipped.filter(s => s.why !== 'θέση χωρίς όνομα').slice(0, 50).map(s => 'γραμμή ' + (s.r + 1) + ': ' + s.why);
  if (rr.stoppedAt) out.stoppedAt = 'γραμμή ' + (rr.stoppedAt.r + 1) + ': ' + rr.stoppedAt.why;
  out.warnings.push(...rr.warnings);
  const cell = (r: number, role: string): string => (out.cols[role] == null ? '' : txt((sheet.rows[r] || [])[out.cols[role]]));
  const names = subNames(o.settings); const unit = isUnit(o.settings);
  const byAsm = new Map(o.people.filter(p => p.asm).map(p => [p.asm, p])); const byKey = new Map(o.people.map(p => [personKey(p), p]));
  const sw = new Map<string, WordStat>(), bw = new Map<string, WordStat>();
  const bump = (m: Map<string, WordStat>, t: string) => { const k = phraseKey(t); if (!k) return; const x = m.get(k); if (x) x.n++; else m.set(k, { key: k, text: t, n: 1 }); };
  for (const p of rr.people) {
    let last = p.last || '', first = p.first || '', father = p.father || '';
    if (!last && !first && p.name) { const s = splitName(p.name, ros.order); if (s) ({ last, first, father } = s); }
    const rank = p.rank; const spec = armOf(rank);
    const status = cell(p.r, 'status'); const sub = cell(p.r, 'sub');
    const x: OwnPerson = { p, last, first, father, rank, spec, kind: p.kind, r: p.r, sub, status };
    out.persons.push(x); out.counts.people++;
    if (status) bump(sw, status);
    if (p.kind === 'ask') { out.counts.ask++; continue; }
    if (p.kind === 'cadre') { out.counts.cadre++; continue; }
    out.counts.soldier++;
    if (sub) bump(bw, sub);
    if (!last || !first) { out.counts.noName++; continue; }
    // ---- the row for the import: only what the file gives (what is missing stays as it is in the app)
    const base = baseRank(rank);
    const app = p.rankConcept ? APP_RANK[p.rankConcept.slice(5)] : undefined;
    const ro = withOrigin({ rank: app || normGreek(base) || 'ΣΤΡ', ...(p.origin && !app ? { origin: p.origin } : {}) }, o.settings.lists);
    const row: Record<string, unknown> = { last: normGreek(last).toUpperCase() === last ? last : last, first, ...(father ? { father } : {}) };
    if (out.cols.rank != null) { row.rank = ro.rank || 'ΣΤΡ'; if (ro.origin) row.origin = ro.origin; }
    const sp = out.cols.spec != null ? normGreek(cell(p.r, 'spec')) : spec; if (out.cols.spec != null || spec) row.spec = sp;
    if (out.cols.asm != null && cell(p.r, 'asm')) row.asm = cell(p.r, 'asm').replace(/\s/g, '');
    if (out.cols.phone != null && cell(p.r, 'phone')) row.phone = cell(p.r, 'phone').replace(/\s/g, '');
    if (out.cols.room != null) { const n = parseInt(cell(p.r, 'room'), 10); row.room = n > 0 ? n : null; }
    if (out.cols.si != null) row.si = normGreek(cell(p.r, 'si'));
    if (out.cols.remarks != null) row.role = cell(p.r, 'remarks') || null;
    if (unit && out.cols.sub != null && sub) {
      const pick = ros.subs[phraseKey(sub)]; const g = guessSub(sub, names);
      const v = pick !== undefined ? pick : g.state === 'sure' ? g.value : '';
      if (v && v !== 'ignore') row.sub = v; else out.unmappedSub++;
    }
    if (unit && out.cols.essos != null && cell(p.r, 'essos')) row.essos = cell(p.r, 'essos');
    const ex = (row.asm && byAsm.get(row.asm as string)) || byKey.get(personKey({ last: row.last as string, first: row.first as string, father: (row.father as string) || '' }));
    if (!ex) Object.assign(row, { rank: row.rank ?? 'ΣΤΡ', spec: row.spec ?? '', father: row.father ?? '', asm: row.asm ?? '', phone: row.phone ?? '', room: row.room ?? null, si: row.si ?? '', role: row.role ?? null, essos: row.essos ?? (o.settings.essos ? essoPersonTxt(o.settings.essos) : '') });
    x.row = row as unknown as ImportRow; out.rows.push(x.row);
  }
  out.statusWords = [...sw.values()]; out.subWords = [...bw.values()];
  if (out.counts.noName) out.warnings.push(out.counts.noName + ' στρατιώτες δεν διαβάστηκαν: το ονοματεπώνυμο δεν χωρίζεται με σιγουριά σε επώνυμο και όνομα.');
  return out;
}

