// biome-ignore-all format: dense table-style code, kept line for line as in main (reformatted it breaks the size limits of rule 6; a later PR splits it)
// The roster of ANOTHER unit: the model of the «Αντιστοίχιση…» screen, the profile, the binding and the trial.
// Purpose: `sheetViews` (what each sheet is), `rosterNeeds` (does the file need «Αντιστοίχιση…»), `buildRosterModel`,
//   `rosterProfileFrom`, `ownBinding`, `rosterTrial` (what will be read and what will change), `previewNotes`.
// Does NOT: read a cell by itself (rosterUnit.ts does), write anything (rosterUnitWrite.ts does) or show anything.
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (src/shared/rosterUnit.ts, #372); the second half, split for the size limit of rule 6.
// Covering test: test/roster-unit.test.ts.
import { normText, phraseKey, type Lexicon } from './lexicon';
import { isUnit } from '../model/mode';
import { personKey } from '../people/personKey';
import type { ImportRow } from '../model/importRow';
import type { SourceBinding } from '../model/bindings';
import type { AppState } from '../model/state';
import type { Person } from '../model/person';
import type { Settings } from '../model/settings';
import type { RawSheet } from './roster';
import { PROFILE_VERSION, type RosterProfile, type TplProfile } from '../model/tplStore';
import {
  BCOL, ROSTER_PROFILE_ID, baseRank, emptyRos, guessSub, guessStatus, lexOf, readOwnRoster, resolveCols, statusLabel, statusOptions, subNames, subOptions,
  type AskView, type ColView, type Opt, type OwnRead, type Role, type SheetRole, type SheetView, type State, type WordView,
} from './rosterUnit';

// ------------------------------------------------------------------ the sheets of the book: which is what
const ABS_RE = /ΑΠΟΝΤ/, PRES_RE = /ΠΑΡΟΝΤ/;
export function sheetViews(sheets: RawSheet[], o: { settings: Settings; ros: RosterProfile | null; lex?: Lexicon }): { views: SheetView[]; master: string } {
  const lex = o.lex || lexOf(o.settings); const ros = o.ros;
  const counts = sheets.map(s => {
    let n = 0, vacant = 0;
    try { const rd = readOwnRoster(s, { settings: o.settings, people: [], ros: emptyRos(s.name), lex }); n = rd.counts.people; vacant = rd.counts.vacant; } catch { /* another sheet */ }
    return { s, n, vacant, fx: s.fx?.size || 0 };
  });
  const best = [...counts].filter(c => !ABS_RE.test(normText(c.s.name)) && !PRES_RE.test(normText(c.s.name))).sort((a, b) => b.n + b.vacant - (a.n + a.vacant))[0];
  const asked = ros?.sheet && sheets.some(s => s.name === ros.sheet) ? ros.sheet : '';
  const master = asked || (best && best.n > 0 ? best.s.name : '');
  const views = counts.map(({ s, n, vacant, fx }): SheetView => {
    const given = ros?.roles[s.name]; const nm = normText(s.name);
    let role: SheetRole; let auto = true; let hint = '';
    if (s.name === master) { role = 'master'; auto = !!asked || counts.filter(c => c.n > 0).length === 1; hint = asked ? '' : counts.filter(c => c.n > 0).length === 1 ? 'το μόνο φύλλο με ονόματα' : 'το φύλλο με τα περισσότερα ονόματα'; }
    else if (given) { role = given; auto = false; }
    else if (n > 0 && ABS_RE.test(nm)) { role = 'abs'; hint = 'λίστα απόντων από τον κατάλογο'; }
    else if (n > 0 && PRES_RE.test(nm)) { role = 'pres'; hint = 'λίστα παρόντων από τον κατάλογο'; }
    else if (n === 0 && fx > 3) { role = 'summary'; hint = 'έχει τύπους και δεν έχει ονόματα'; }
    else { role = 'skip'; hint = n > 0 ? 'έχει ονόματα· πες μου αν είναι λίστα που βγαίνει από τον κατάλογο' : ''; auto = true; }
    if (s.name === master && given && given !== 'skip') role = 'master';
    return { name: s.name, role, auto, people: n, rows: s.rows.length, formulas: fx, hint: vacant && s.name === master ? hint + (hint ? ' · ' : '') + vacant + ' θέσεις χωρίς όνομα' : hint };
  });
  return { views, master };
}

// Does the file need «Αντιστοίχιση…»? Yes when the existing reader would get it wrong: cadre inside the list, ranks it does not know, ΙΛΗ words it does not know
export function rosterNeeds(sheets: RawSheet[], settings: Settings): number {
  const { master } = sheetViews(sheets, { settings, ros: null }); const s = sheets.find(x => x.name === master); if (!s) return 0;
  const lex = lexOf(settings);
  const rd = readOwnRoster(s, { settings, people: [], ros: emptyRos(s.name), lex, assume: 'soldier' });
  // in our own file everybody is a soldier: the ranks that exist in both lists (ΛΧΙΑΣ, ΔΕΑ) are not asked there
  const asks = rd.asks.length;
  return rd.counts.cadre + asks + rd.subWords.filter(w => guessSub(w.text, subNames(settings)).state !== 'sure').length * (isUnit(settings) ? 1 : 0);
}

// ------------------------------------------------------------------ the model of the screen
export interface RosterModel {
  found: boolean; master: string; sheets: SheetView[]; cols: ColView[]; header: number; read: OwnRead | null;
  statusWords: WordView[]; subWords: WordView[]; asks: AskView[]; statusOptions: Opt[]; subOptions: Opt[]; issues: string[];
}
export interface ModelIn { settings: Settings; people: Person[]; sheets: RawSheet[]; ros: RosterProfile }
export function buildRosterModel(o: ModelIn): RosterModel {
  const lex = lexOf(o.settings); const { views, master: m0 } = sheetViews(o.sheets, { settings: o.settings, ros: o.ros, lex });
  const master = o.ros.sheet && o.sheets.some(s => s.name === o.ros.sheet) ? o.ros.sheet : m0;
  const sheet = o.sheets.find(s => s.name === master);
  const out: RosterModel = { found: false, master, sheets: views.map(v => (v.name === master ? { ...v, role: 'master' } : v.role === 'master' ? { ...v, role: 'skip' } : v)), cols: [], header: -1, read: null, statusWords: [], subWords: [], asks: [], statusOptions: statusOptions(lex), subOptions: subOptions(o.settings), issues: [] };
  if (!sheet) { out.issues.push('Δεν υπάρχει φύλλο με ονόματα.'); return out; }
  const ros = { ...o.ros, sheet: master };
  const rd = readOwnRoster(sheet, { settings: o.settings, people: o.people, ros, lex }); out.read = rd; out.found = rd.found; out.header = rd.header;
  const rc = resolveCols(sheet, ros, lex); out.cols = rc ? rc.cols : [];
  const names = subNames(o.settings);
  out.statusWords = rd.statusWords.map(w => {
    const pick = ros.status[w.key]; const g = guessStatus(w.text, lex);
    if (pick !== undefined) return { ...w, state: pick === 'ignore' ? 'ignored' as State : pick ? 'mine' as State : 'unknown' as State, value: pick, why: '' };
    return { ...w, state: g.state, value: g.state === 'sure' ? g.value : '', ...(g.state === 'suggest' ? { suggest: g.value, suggestText: statusLabel(lex, g.value) } : {}), why: g.why };
  });
  out.subWords = rd.subWords.map(w => {
    const pick = ros.subs[w.key]; const g = guessSub(w.text, names);
    if (pick !== undefined) return { ...w, state: pick === 'ignore' || pick === '' ? 'ignored' as State : 'mine' as State, value: pick || 'ignore', why: '' };
    return { ...w, state: g.state, value: g.state === 'sure' ? g.value : '', ...(g.state === 'suggest' ? { suggest: g.value, suggestText: g.value } : {}), why: g.why };
  });
  out.asks = rd.asks.map(a => ({ key: phraseKey(a.rank) || '·', rank: a.rank || '(κενός βαθμός)', n: a.rows.length, value: '', ...(a.proposal && a.proposal !== 'ask' ? { proposal: a.proposal } : {}), why: a.why }));
  // ranks the user answered are no longer «ask» in the read: they show so that they can be changed
  for (const [k, v] of Object.entries(ros.ranks)) if (!out.asks.some(a => a.key === k)) { const r = rd.persons.find(p => phraseKey(baseRank(p.rank)) === k); out.asks.push({ key: k, rank: r ? baseRank(r.rank) : k, n: rd.persons.filter(p => phraseKey(baseRank(p.rank)) === k).length, value: v, why: 'απάντησες εσύ' }); }
  for (const a of out.asks) if (ros.ranks[a.key]) a.value = ros.ranks[a.key];
  if (!('last' in rd.cols) && !('name' in rd.cols)) out.issues.push('Δεν υπάρχει στήλη με επώνυμο ή ονοματεπώνυμο.');
  if (rd.cols.name != null && rd.cols.last == null && !ros.order) out.issues.push('Το ονοματεπώνυμο είναι σε ένα κελί: πες ποιο είναι πρώτο, το επώνυμο ή το όνομα.');
  if (rd.cols.rank == null) out.issues.push('Δεν βρέθηκε στήλη βαθμού: χωρίς βαθμό δεν ξεχωρίζουν τα στελέχη από τους στρατιώτες (ρωτιούνται όλοι).');
  return out;
}

// What is saved: what is in the draft now (the screen changes it only with what the user does)
export function rosterProfileFrom(m: RosterModel, ros: RosterProfile, prev: TplProfile | null): TplProfile {
  const draft: RosterProfile = { ...ros, sheet: m.master };
  return { v: PROFILE_VERSION, id: prev?.id ?? ROSTER_PROFILE_ID, kind: 'roster', ...(prev?.name ? { name: prev.name } : {}), fp: prev?.fp ?? { sheets: [], regions: [] }, elements: prev?.elements ?? [], words: prev?.words ?? {}, ignore: prev?.ignore ?? [], ros: draft, ...(prev?.ours ? { ours: prev.ours } : {}) };
}

// The binding (SourceBinding) saved for the file: the columns of the master list, without the status
export function ownBinding(rd: OwnRead, file: string, prev?: Partial<SourceBinding>): SourceBinding {
  const cols: Record<string, number> = {};
  for (const [role, c] of Object.entries(rd.cols)) { const k = BCOL[role as Role]; if (k) cols[k] = c; }
  return { file, sheet: rd.sheet, header: rd.header, cols, write: prev?.write ?? true, scope: prev?.scope ?? 'active', own: true };
}

// ------------------------------------------------------------------ trial: what will be read and what will change
export interface Trial {
  people: number; cadre: number; soldier: number; asked: number; vacant: number; noName: number; unmappedSub: number;
  add: number; change: number; same: number; missing: number; status: { label: string; n: number }[]; unknownStatus: string[]; unknownSub: string[];
  derived: { name: string; role: string; rows: number; refill: boolean }[]; warnings: string[]; stopped: string;
}
export function rosterTrial(o: { settings: Settings; sheets: RawSheet[]; ros: RosterProfile; state: AppState; rosterChanges: (s: AppState, rows: ImportRow[]) => { changes: unknown[]; same: number } }): Trial {
  const m = buildRosterModel({ settings: o.settings, people: o.state.people, sheets: o.sheets, ros: o.ros }); const rd = m.read;
  const lex = lexOf(o.settings);
  const t: Trial = { people: 0, cadre: 0, soldier: 0, asked: 0, vacant: 0, noName: 0, unmappedSub: 0, add: 0, change: 0, same: 0, missing: 0, status: [], unknownStatus: [], unknownSub: [], derived: [], warnings: [], stopped: '' };
  if (!rd || !rd.found) return t;
  t.people = rd.counts.people; t.cadre = rd.counts.cadre; t.soldier = rd.counts.soldier; t.asked = rd.counts.ask; t.vacant = rd.counts.vacant; t.noName = rd.counts.noName; t.unmappedSub = rd.unmappedSub; t.stopped = rd.stoppedAt || '';
  const byAsm = new Set(o.state.people.filter(p => p.asm).map(p => p.asm)); const byKey = new Set(o.state.people.map(p => personKey(p)));
  for (const r of rd.rows) { const ex = (r.asm && byAsm.has(r.asm)) || byKey.has(personKey({ last: r.last, first: r.first, father: r.father || '' })); if (!ex) t.add++; }
  const ch = o.rosterChanges(o.state, rd.rows); t.change = ch.changes.length; t.same = ch.same;
  const inFile = new Set(rd.rows.map(r => personKey({ last: r.last, first: r.first, father: r.father || '' })));
  t.missing = o.state.people.filter(p => p.active && !inFile.has(personKey(p)) && !(p.asm && rd.rows.some(r => r.asm === p.asm))).length;
  const tally = new Map<string, number>();
  for (const w of m.statusWords) { const lab = w.state === 'unknown' ? '' : w.value === 'ignore' ? '' : statusLabel(lex, w.value); if (!lab) { t.unknownStatus.push(w.text); continue; } tally.set(lab, (tally.get(lab) || 0) + w.n); }
  t.status = [...tally].map(([label, n]) => ({ label, n }));
  t.unknownSub = m.subWords.filter(w => w.state === 'unknown').map(w => w.text);
  for (const v of m.sheets) if (v.role === 'abs' || v.role === 'pres') t.derived.push({ name: v.name, role: v.role, rows: v.people, refill: o.ros.refill.includes(v.name) });
  t.warnings = rd.warnings;
  return t;
}

// The lines of the preview «Τι θα αλλάξει»: the cadre, the places, the status as information
export function previewNotes(rd: OwnRead, ros: RosterProfile, lex: Lexicon, settings: Settings): string[] {
  const out: string[] = [];
  if (rd.counts.cadre) out.push(rd.counts.cadre + ' στελέχη βρέθηκαν στη λίστα και δεν μπαίνουν στους στρατιώτες (τα στελέχη μπαίνουν από το αρχείο Στελεχών).');
  if (rd.counts.ask) out.push(rd.counts.ask + ' γραμμές με βαθμό που δεν ξέρω (' + rd.asks.map(a => (a.rank || 'κενός') + ' ×' + a.rows.length).slice(0, 6).join(', ') + '): δεν μπήκαν. Πες στην «Αντιστοίχιση…» αν είναι στελέχη ή στρατιώτες.');
  if (rd.counts.vacant) out.push(rd.counts.vacant + ' θέσεις με αριθμό και χωρίς όνομα: μένουν κενές, δεν είναι άτομα.');
  if (rd.unmappedSub) out.push(rd.unmappedSub + ' στρατιώτες έχουν ΙΛΗ που δεν αντιστοιχεί ακόμα σε Λόχο / Ίλα: δεν άλλαξε.');
  if (rd.statusWords.length) {
    const parts = rd.statusWords.map(w => {
      const pick = ros.status[w.key]; const g = guessStatus(w.text, lex);
      const v = pick !== undefined ? pick : g.state === 'sure' ? g.value : '';
      return w.text.toUpperCase() + ' ' + w.n + (v && v !== 'ignore' ? '' : ' (δεν το ξέρω)');
    });
    out.push('Κατάσταση στο αρχείο (πληροφορία, δεν γίνεται κατάσταση με ημερομηνίες): ' + parts.slice(0, 10).join(' · ') + (parts.length > 10 ? ' …' : ''));
  }
  void settings;
  return out;
}

