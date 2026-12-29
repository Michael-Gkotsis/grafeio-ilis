// biome-ignore-all format: dense table-style code, kept line for line as in main (reformatted it breaks the size limits of rule 6; a later PR splits it)
// The roster of ANOTHER unit: writing back to its file (what rosterUnit.ts reads).
// Purpose: `ownSnap` (what the file holds now, per person), `planOwnWrite` (the cells to write), `planSourceOwn` (the same as
//   `planSource`, but a file with `b.own` goes through `planOwnWrite`).
// Rules:
//   - only the mapped columns are written, only on rows of matching people, and only what changed in the app since the last read
//   - a cell is written only if it still holds what the app read (or is empty); else it holds the user's own text and stays (and is reported)
//   - no row is deleted, no new row in the middle: a new soldier goes to the next empty numbered row of the table, else it is reported
//   - the lists of absent / present are refilled only if the user ticked them and only on soldier rows they already have; the totals (formulas) are not touched
// Does NOT: write the file (main/unitWrite.ts passes the plan to safeWrite) or read the master list (rosterUnit.ts).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (src/shared/rosterUnitWrite.ts, #372).
// Covering test: test/roster-unit.test.ts.
import { normGreek } from '../lib/text';
import { phraseKey } from './lexicon';
import { fullName, type Person } from '../model/person';
import type { AppState } from '../model/state';
import { guestOf } from '../esso/guests';
import { absenceOfPerson } from '../statuses/absence';
import { cellText } from './cellText';
import { makeMatcher } from './peopleMatch';
import { personVals, type FullPlan, type PersonSnap } from './peopleSnap';
import { planSource, type SyncMeta } from './planSource';
import { tableRows } from './tableRows';
import { same, type WVal } from './writeCells';
import type { ListKind, SourceBinding } from '../model/bindings';
import type { RawSheet } from './roster';
import type { ISODate } from '../lib/dates';
import { baseRank, guessSub, guessStatus, lexOf, readOwnRoster, resolveCols, rosterProfileOf, subNames, type OwnRead } from './rosterUnit';
import type { RosterProfile } from '../model/tplStore';

const KEYS = ['rank', 'spec', 'last', 'first', 'father', 'asm', 'phone', 'room', 'sub', 'remarks', 'essos', 'si'] as const;
export interface OtherSet { sheet: string; r: number; c: number; v: WVal }
export type OwnPlan = FullPlan & { other?: OtherSet[]; conflicts?: string[] };

// the rank as the unit writes it: with the weapon in brackets when the file has no Ο/Σ column
const rankCellOf = (v: PersonSnap, b: SourceBinding, had: string) => {
  const base = v.rank || ''; if (b.cols.spec != null) return base;
  return /\([^)]*\)\s*$/.test(had) || v.spec ? base + (v.spec ? ' (' + v.spec + ')' : '') : base;
};
// The ΙΛΗ codes and ΚΑΤΑΣΤΑΣΗ words as the unit writes them (the first cell that has them)
function spellings(sheet: RawSheet, col: number | undefined, recs: number[]): Map<string, string> {
  const m = new Map<string, string>(); if (col == null) return m;
  for (const r of recs) { const t = cellText((sheet.rows[r] || [])[col]); const k = phraseKey(t); if (k && !m.has(k)) m.set(k, t); }
  return m;
}

// A scan with every column that has text in the header as known (e.g. ΚΑΤΑΣΤΑΣΗ, which is not written back): an own place without a person but with text there does not stop the scan (as in the read)
function scanOwn(sheet: RawSheet, b: SourceBinding) {
  const cols: Record<string, number> = { ...b.cols };
  const used = Object.values(b.cols);
  for (const [c, v] of (sheet.rows[b.header] || []).entries()) if (cellText(v) && !used.includes(c)) cols['h' + c] = c;
  return tableRows(sheet, b.header, cols);
}

export function ownSnap(sheet: RawSheet, b: SourceBinding, people: Person[]): Record<number, PersonSnap> {
  const match = makeMatcher(people); const out: Record<number, PersonSnap> = {};
  for (const { v } of scanOwn(sheet, b).records) { const m = match(v); if (m.pid == null || out[m.pid]) continue; const p = people.find(x => x.id === m.pid)!; out[m.pid] = personVals(p, b); }
  return out;
}

export function planOwnWrite(sheet: RawSheet, b: SourceBinding, s: AppState, meta: SyncMeta | undefined, today: ISODate, others: RawSheet[] = []): OwnPlan {
  const psnap: Record<number, PersonSnap> = Object.fromEntries(s.people.map(p => [p.id, personVals(p)]));
  const ros = rosterProfileOf(s.settings)?.ros as RosterProfile | undefined;
  const plan: OwnPlan = { sets: [], insert: null, inserts: [], deletes: [], header: [], keys: [], added: 0, changed: 0, cleared: 0, foreign: 0, notFound: [], snap: { ...(meta?.snap || {}) }, psnap, fresh: [], gone: [], grow: null, other: [], conflicts: [] };
  const lex = lexOf(s.settings); const names = subNames(s.settings);
  const scan = scanOwn(sheet, b);
  const recRows = scan.records.map(x => x.r);
  const subSp = spellings(sheet, b.cols.sub, recRows);
  const subCode = new Map<string, string>();     // name of the Λόχος/Ίλα -> the code of the unit
  for (const [k, t] of subSp) { const pick = ros?.subs[k]; const g = guessSub(t, names); const v = pick !== undefined ? pick : g.state === 'sure' ? g.value : ''; if (v && v !== 'ignore' && !subCode.has(v)) subCode.set(v, t); }
  const codeName = (t: string) => { const k = phraseKey(t); const pick = ros?.subs[k]; const g = guessSub(t, names); return pick !== undefined ? pick : g.state === 'sure' ? g.value : ''; };
  const match = makeMatcher(s.people); const pm = new Map(s.people.map(p => [p.id, p]));
  const rowOf = new Map<number, number>();      // pid -> row
  for (const { r, v } of scan.records) { const m = match(v); if (m.pid != null && !m.alts && !rowOf.has(m.pid)) rowOf.set(m.pid, r); }
  const cellOf = (r: number, k: string) => (b.cols[k] == null ? '' : cellText((sheet.rows[r] || [])[b.cols[k]]));
  // does the cell hold the old value of the app (or nothing)?
  const holds = (k: string, r: number, old: PersonSnap): boolean => {
    const t = cellOf(r, k); if (t === '') return true;
    if (k === 'rank') return phraseKey(baseRank(t)) === phraseKey(old.rank || '') || lex.match(baseRank(t), { kinds: ['rank'] }).concept === lex.match(old.rank || '', { kinds: ['rank'] }).concept && lex.match(old.rank || '', { kinds: ['rank'] }).concept != null;
    if (k === 'sub') return codeName(t) === (old.sub || '') || normGreek(codeName(t)) === normGreek(old.sub || '');
    if (k === 'asm' || k === 'phone') return t.replace(/\s/g, '') === (old[k] || '');
    return normGreek(t) === normGreek(old[k] || '');
  };
  const val = (k: string, cur: PersonSnap, had: string): WVal => {
    if (k === 'rank') return rankCellOf(cur, b, had) || null;
    if (k === 'sub') return cur.sub ? subCode.get(names.find(n => normGreek(n) === normGreek(cur.sub)) || cur.sub) ?? null : null;
    if (k === 'room') return cur.room ? Number(cur.room) : null;
    if (k === 'asm' || k === 'phone') return cur[k] ? (/^[1-9]\d{0,14}$/.test(cur[k]) ? Number(cur[k]) : cur[k]) : null;
    return cur[k] ? cur[k] : null;
  };
  for (const p of s.people) {
    const old = plan.snap![p.id]; if (!old) continue;
    const cur = personVals(p, b); const r = rowOf.get(p.id);
    const keys = KEYS.filter(k => b.cols[k] != null && k !== 'spec' || (k === 'spec' && b.cols.spec != null)).filter(k => (cur[k] || '') !== (old[k] || '') && (cur[k] !== '' || k === 'remarks'));
    const rankSpec = b.cols.spec == null && b.cols.rank != null && cur.spec !== old.spec && !keys.includes('rank');
    if (rankSpec) keys.push('rank');
    if (!keys.length) { plan.snap![p.id] = cur; continue; }
    if (r == null) { plan.notFound.push(fullName(p)); continue; }
    let ok = true; let ch = false;
    for (const k of keys) {
      if (k === 'sub' && cur.sub && !subCode.has(names.find(n => normGreek(n) === normGreek(cur.sub)) || cur.sub)) { plan.conflicts!.push(fullName(p) + ': η ΙΛΗ «' + cur.sub + '» δεν έχει κωδικό στο αρχείο, δεν γράφτηκε'); ok = false; continue; }
      if (!holds(k, r, k === 'rank' ? { ...old, rank: old.rank } : old)) { plan.conflicts!.push(fullName(p) + ': το κελί «' + (b.cols[k] != null ? cellOf(r, k) : '') + '» έχει δικό σου κείμενο, δεν γράφτηκε'); ok = false; continue; }
      const had = cellOf(r, k); const v = val(k, cur, had);
      if (!same((sheet.rows[r] || [])[b.cols[k]], v)) { plan.sets.push({ r, c: b.cols[k], v }); ch = true; }
    }
    if (ch) plan.changed++;
    if (ok) plan.snap![p.id] = cur;
  }
  // new people from the app: the next empty numbered row of the table (never a new row in the middle, never a delete)
  const lastRec = recRows.length ? recRows[recRows.length - 1] : b.header;
  const free = scan.free.filter(r => r > lastRec); const takenFree = new Set<number>();
  const inSheet = (p: Person) => rowOf.has(p.id) || scan.records.some(x => { const m = match(x.v); return m.pid === p.id; });
  const fresh = s.people.filter(p => p.added && p.active && !guestOf(s.settings, p) && !plan.snap![p.id]).sort((a, c) => a.last.localeCompare(c.last, 'el') || a.first.localeCompare(c.first, 'el'));
  const lost: string[] = [];
  for (const p of fresh) {
    if (inSheet(p)) { plan.snap![p.id] = personVals(p, b); plan.keys.push(String(p.id)); continue; }
    const r = free.find(x => !takenFree.has(x));
    if (r == null) { lost.push(fullName(p)); continue; }
    takenFree.add(r); const cur = personVals(p, b);
    for (const k of KEYS) if (b.cols[k] != null && cur[k]) {
      if (k === 'sub' && !val('sub', cur, '')) { plan.conflicts!.push(fullName(p) + ': η ΙΛΗ «' + cur.sub + '» δεν έχει κωδικό στο αρχείο, δεν γράφτηκε'); continue; }
      plan.sets.push({ r, c: b.cols[k], v: val(k, cur, '') });
    }
    if (b.cols.name != null) plan.sets.push({ r, c: b.cols.name, v: p.last + ' ' + p.first });
    if (b.cols.aa != null && cellText((sheet.rows[r] || [])[b.cols.aa]) === '') plan.sets.push({ r, c: b.cols.aa, v: recRows.length + takenFree.size });
    plan.snap![p.id] = cur; plan.keys.push(String(p.id)); plan.fresh!.push(p.id); plan.added++;
  }
  if (lost.length) plan.warn = ['Δεν υπάρχει κενή αριθμημένη γραμμή στο φύλλο «' + b.sheet + '» για: ' + lost.join(', ') + '. Προσθέστε γραμμές με το χέρι· η εφαρμογή δεν βάζει γραμμές στη μέση ούτε σβήνει.'];
  // what the app wrote before and no longer exists: the row stays (reported, not deleted)
  const goneN = [...new Set((meta?.keys || []).map(Number))].filter(id => !pm.has(id)).length;
  if (goneN) plan.warn = [...(plan.warn || []), goneN + ' γραμμές που είχε βάλει η εφαρμογή δεν υπάρχουν πια στην εφαρμογή· μένουν στο αρχείο, σβήστε τις με το χέρι αν θέλετε.'];
  plan.foreign = scan.records.filter(x => match(x.v).pid == null).length;
  // lists of absent / present (only the ones the user ticked): status and ΙΛΗ of the soldiers who already have a row
  if (ros && ros.refill.length) derived(plan, sheet, s, ros, today, others, subSp, lex);
  if (plan.conflicts!.length) plan.warn = [...(plan.warn || []), ...plan.conflicts!.slice(0, 8), ...(plan.conflicts!.length > 8 ? ['… και ' + (plan.conflicts!.length - 8) + ' ακόμα'] : [])];
  return plan;
}

function derived(plan: OwnPlan, master: RawSheet, s: AppState, ros: RosterProfile, today: ISODate, others: RawSheet[], subSp: Map<string, string>, lex: ReturnType<typeof lexOf>) {
  // the ΚΑΤΑΣΤΑΣΗ words of the unit: the word counts as it is written in the master list
  const rm = resolveCols(master, ros, lex); const sc = rm?.byRole.status;
  const sp = new Map<string, string>(); const wordVal = new Map<string, string>();
  if (sc != null && rm) for (let r = rm.reg.headerRows[1] + 1; r < master.rows.length; r++) {
    const t = cellText((master.rows[r] || [])[sc]); const k = phraseKey(t); if (!k) continue;
    if (!sp.has(k)) { sp.set(k, t); const pick = ros.status[k]; const g = guessStatus(t, lex); wordVal.set(k, pick !== undefined ? pick : g.state === 'sure' ? g.value : ''); }
  }
  const wordFor = (reason: string): string | null => { for (const [k, v] of wordVal) if (v && v !== 'ignore' && v !== 'present' && normGreek(lex.label(v) || v.replace(/^own:/, '')) === normGreek(reason)) return sp.get(k)!; return null; };
  const presentWord = (() => { for (const [k, v] of wordVal) if (v === 'present') return sp.get(k)!; return null; })();
  const names = subNames(s.settings);
  const subCode = new Map<string, string>(); for (const [k, t] of subSp) { const pick = ros.subs[k]; const g = guessSub(t, names); const v = pick !== undefined ? pick : g.state === 'sure' ? g.value : ''; if (v && v !== 'ignore' && !subCode.has(v)) subCode.set(v, t); }
  const moves: string[] = [];
  for (const name of ros.refill) {
    const sh = others.find(x => x.name === name); const role = ros.roles[name]; if (!sh || (role !== 'abs' && role !== 'pres')) continue;
    const rd: OwnRead = readOwnRoster(sh, { settings: s.settings, people: s.people, ros: { ...ros, sheet: name }, lex }); if (!rd.found) continue;
    const match = makeMatcher(s.people);
    for (const x of rd.persons) {
      if (x.kind !== 'soldier') continue;
      const m = match({ last: x.last, first: x.first, father: x.father, asm: rd.cols.asm != null ? (sh.rows[x.r] || [])[rd.cols.asm] ?? null : null } as never);
      const p = m.pid != null ? s.people.find(q => q.id === m.pid) : undefined; if (!p || m.alts) continue;
      const ab = absenceOfPerson(s, p, today);
      if ((role === 'abs') !== ab.absent) { moves.push(fullName(p) + ' (' + name + ')'); continue; }
      const want = ab.absent ? wordFor(ab.reason) : presentWord;
      const put = (col: number | undefined, v: string | null, old: string) => {
        if (col == null || v == null) return;
        const cur = cellText((sh.rows[x.r] || [])[col]);
        if (cur === v) return;
        if (cur !== '' && phraseKey(cur) !== phraseKey(old) && !wordVal.has(phraseKey(cur)) && !subSp.has(phraseKey(cur))) { plan.conflicts!.push(fullName(p) + ' (' + name + '): το κελί έχει δικό σου κείμενο, δεν γράφτηκε'); return; }
        plan.other!.push({ sheet: name, r: x.r, c: col, v });
      };
      put(rd.cols.status, want, x.status);
      if (p.sub && rd.cols.sub != null && subCode.get(p.sub)) put(rd.cols.sub, subCode.get(p.sub)!, x.sub);
    }
  }
  if (moves.length) plan.warn = [...(plan.warn || []), moves.length + ' στρατιώτες πρέπει να αλλάξουν λίστα (απόντες / παρόντες)· δεν μετακινούνται από την εφαρμογή: ' + moves.slice(0, 5).join(', ') + (moves.length > 5 ? '…' : '')];
}

// The same as planSource, but a file of another unit (`b.own`) uses the plan above
export function planSourceOwn(kind: ListKind, sheet: RawSheet | null, b: SourceBinding, s: AppState, meta: SyncMeta | undefined, today: ISODate, others?: RawSheet[]): FullPlan {
  if (kind === 'people' && b.own && sheet) return planOwnWrite(sheet, b, s, meta, today, others ?? []);
  return planSource(kind, sheet, b, s, meta, today, kind === 'people' ? others : undefined);
}
