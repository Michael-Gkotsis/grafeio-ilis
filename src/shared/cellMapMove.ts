// «Το αρχείο άλλαξε» (βήμα 4α του «Χάρτη προτύπου», Michael 4/12). Η μονάδα άλλαξε το έντυπό της στο Excel: κατέβασε τον πίνακα, πρόσθεσε ή έσβησε γραμμή ή στήλη.
// Η εφαρμογή κρατά αντίγραφο του αρχείου όπως ήταν όταν αποθηκεύτηκε ο χάρτης (main/cellMapKeep.ts). Εδώ, με καθαρές συναρτήσεις, συγκρίνει το αντίγραφο με το
// νέο αρχείο και βρίσκει ξανά τα κελιά του χάρτη. Τίποτα εδώ δεν γράφει σε αρχείο και τίποτα δεν αποθηκεύεται: ο χάρτης που βγαίνει είναι πρόχειρο για την οθόνη «Χάρτης…».
//   priorMaps = οι έτοιμοι χάρτες του ίδιου εντύπου (ίδιο όνομα αρχείου) για άλλη μορφή του αρχείου, ο πιο πρόσφατος πρώτος
//   sameForm  = τα σταθερά κείμενα, οι τύποι και οι ενώσεις είναι ίδια στα ίδια κελιά (άλλαξαν μόνο όσα γράφει η εφαρμογή, π.χ. τα χθεσινά ονόματα): ο χάρτης ισχύει όπως είναι
//   movePlan  = ποια γραμμή και ποια στήλη του παλιού είναι ποια του νέου. Γραμμή με μοναδικό κείμενο βρίσκεται ξανά από αυτό, με τη σειρά που έχουν οι γραμμές
//               στο φύλλο· οι γραμμές κάτω από αυτήν (ως την επόμενη) ταιριάζουν μόνο μέσα στο ίδιο κομμάτι· γραμμή χωρίς κείμενο κρατά την απόστασή της από πάνω.
//               Οι αλλαγές γραμμών του χάρτη (RowOp) ξαναγράφονται για τις γραμμές του νέου αρχείου· όποια δεν ξαναγράφεται φεύγει μαζί με όσες την ακολουθούν.
//   moveMap   = ο χάρτης για το νέο αρχείο (ποτέ done: ο χρήστης τον βλέπει και τον αποθηκεύει) και τι έγινε με κάθε κελί: ίδια θέση, άλλη θέση, δεν βρέθηκε.
// Ό,τι δεν βρίσκεται με βεβαιότητα δεν μεταφέρεται: η οθόνη το ρωτά ξανά. Επικεφαλίδα της ΗΚΑΙ μεταφέρεται μόνο όταν το νέο κελί έχει το ίδιο κείμενο.
import { upperKey } from './text';
import { liveGrow, rcRef, refRC } from './cellMapEdit';
import { cellMapsOf, type CellMap, type MapHead, type MapSlot, type RowOp } from './cellMap';
import { hkDraftOf, hkSlots, isLabel, type HkSheet } from './cellMapHk';
import type { Phase, Settings } from './domain';

// το φύλλο όπως το διαβάζει το main: κείμενα κελιών, κελιά με τύπο, κελιά μέσα σε ένωση (όχι το πρώτο της)
export type MoveSheet = HkSheet;
const LETTER = /\p{L}/u;
const norm = (t: string | undefined): string => upperKey(t || '').replace(/\s+/g, ' ').trim();
const sameName = (a: string, b: string): boolean => upperKey(a) === upperKey(b);

export function priorMaps(st: Pick<Settings, 'cellMaps'>, kind: CellMap['kind'], name: string, hash: string, phase?: Phase): CellMap[] {
  return cellMapsOf(st).filter(m => m.done && m.kind === kind && m.hash !== hash && sameName(m.name, name) && (kind !== 'services' || m.phase === phase)).reverse();
}

// ---- οι γραμμές και οι στήλες του εντύπου με ταυτότητα: θετικός αριθμός = γραμμή (στήλη) του αρχείου, αρνητικός = αντίγραφο μιας αλλαγής (ίδιος αριθμός στο παλιό και στο νέο)
// Για τις γραμμές, μια «νέα γραμμή» της ΗΚΑΙ (βήμα 4β) είναι αντίγραφο ακριβώς κάτω από τις γραμμές της· μια «νέα στήλη» είναι το ίδιο για τις στήλες.
type Lines = { t: 'del'; r: number; n: number } | { t: 'copy'; r: number; n: number; to: number };
const rowsOp = (op: RowOp): Lines | null => (op.t === 'col' ? null : op.t === 'row' ? { t: 'copy', r: op.r, n: op.n, to: op.r + op.n - 1 } : op);
const colsOp = (op: RowOp): Lines | null => (op.t === 'col' ? { t: 'copy', r: op.c, n: op.n, to: op.c + op.n - 1 } : null);
const idsTo = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);
function runOp(list: number[], op: Lines, made: number[]): void { if (op.t === 'del') list.splice(op.r - 1, op.n); else list.splice(op.to, 0, ...made); }
const maxLine = (sh: MoveSheet, d: 'r' | 'c'): number => [...Object.keys(sh.texts), ...sh.fx].reduce((a, ref) => Math.max(a, refRC(ref)[d]), 0);
const plainSlots = (m: Pick<CellMap, 'slots'>): MapSlot[] => m.slots.filter(x => !x.sheet);
// πόσες γραμμές (στήλες) του παλιού αρχείου μετρούν: όσες έχουν κείμενο, κελί του χάρτη ή αλλαγή
function oldCount(old: MoveSheet, m: Pick<CellMap, 'slots' | 'ops'>, d: 'r' | 'c'): number {
  const ops = (m.ops || []).map(d === 'r' ? rowsOp : colsOp).filter((o): o is Lines => !!o);
  return Math.max(maxLine(old, d), ...plainSlots(m).map(x => refRC(x.ref)[d]), ...ops.map(o => o.r + o.n), ...ops.map(o => (o.t === 'copy' ? o.to : 0))) + ops.reduce((a, o) => a + o.n, 0) + 1;
}
// οι γραμμές (στήλες) του παλιού εντύπου μετά από όλες τις αλλαγές του χάρτη (θέση → ταυτότητα)
function oldLines(old: MoveSheet, m: Pick<CellMap, 'slots' | 'ops'>, d: 'r' | 'c'): number[] {
  const list = idsTo(oldCount(old, m, d)); let next = 0;
  for (const op of m.ops || []) { const o = (d === 'r' ? rowsOp : colsOp)(op); if (o) runOp(list, o, o.t === 'copy' ? list.slice(o.r - 1, o.r - 1 + o.n).map(() => --next) : []); }
  return list;
}
// τα κελιά του χάρτη στις γραμμές και στις στήλες του ΑΡΧΕΙΟΥ (πριν από τις αλλαγές): δεν είναι σταθερό κείμενο, ό,τι έχουν το έγραψε η εφαρμογή ή ο χρήστης στην προηγούμενη χρήση
function dataCells(old: MoveSheet, m: Pick<CellMap, 'slots' | 'ops'>): { r: number; c: number }[] {
  const rows = oldLines(old, m, 'r'), cols = oldLines(old, m, 'c'); const out: { r: number; c: number }[] = [];
  for (const x of plainSlots(m)) { const a = refRC(x.ref); const r = rows[a.r - 1], c = cols[a.c - 1]; if (r > 0 && c > 0) out.push({ r, c }); }
  return out;
}

// ---- ίδιο έντυπο: κάθε κείμενο με γράμμα (εκτός από τα κελιά του χάρτη), κάθε τύπος και κάθε ένωση είναι στο ίδιο κελί
export function sameForm(old: MoveSheet, now: MoveSheet, m: Pick<CellMap, 'slots' | 'ops'>): boolean {
  const skip = new Set(dataCells(old, m).map(x => rcRef(x.r, x.c)));
  const key = (sh: MoveSheet): string => {
    const fx = new Set(sh.fx);
    const labels = Object.entries(sh.texts).filter(([ref, t]) => !skip.has(ref) && !fx.has(ref) && LETTER.test(t)).map(([ref, t]) => ref + '=' + norm(t)).sort();
    return JSON.stringify([labels, [...sh.fx].sort(), [...(sh.kids || [])].sort()]);
  };
  return key(old) === key(now);
}

// ---- ταίριασμα γραμμών (ή στηλών) με τα σταθερά τους κείμενα
// 1. Γραμμή με ΜΟΝΑΔΙΚΟ κείμενο (το έχει μόνο αυτή η γραμμή του παλιού φύλλου: «ΘΑΛΑΜΟΦΥΛΑΚΕΣ», «Λοχίες») βρίσκεται ξανά από αυτό, με τη σειρά που έχουν οι γραμμές.
// 2. Οι γραμμές ανάμεσα σε δύο τέτοιες (κείμενα που επαναλαμβάνονται: «1ο», «06:00», τύποι) ταιριάζουν μόνο μέσα στο ίδιο κομμάτι του νέου φύλλου, με τα κείμενά τους
//    και με τη σειρά τους: δεν πηδούν ποτέ σε άλλη υπηρεσία. Το κομμάτι σταματά στην πρώτη γραμμή με μοναδικό κείμενο που δεν βρέθηκε ξανά, και στην πρώτη νέα
//    γραμμή με κείμενο που το παλιό φύλλο δεν είχε πουθενά (έξω από τις στήλες όπου γράφει η εφαρμογή).
// 3. Γραμμή χωρίς κανένα σταθερό κείμενο (γραμμές ονομάτων) κρατά την απόστασή της από την ταιριασμένη γραμμή που έχει από πάνω, και μόνο αν η νέα γραμμή εκεί
//    δεν έχει κείμενο έξω από τα κελιά όπου γράφει η εφαρμογή.
type Sig = Map<string, number>;   // κείμενο → πόσες φορές το έχει η γραμμή
interface Tok { r: number; c: number; k: string }
function tokens(sh: MoveSheet, skip: Set<string>): Tok[] {
  const fx = new Set(sh.fx); const out: Tok[] = [];
  for (const ref of new Set([...Object.keys(sh.texts), ...sh.fx])) {
    if (skip.has(ref)) continue; const { r, c } = refRC(ref); if (!r) continue;
    const k = fx.has(ref) ? '=' : norm(sh.texts[ref]); if (k) out.push({ r, c, k });   // ένας τύπος μετρά ως «εδώ έχει τύπο», όχι με το αποτέλεσμά του
  }
  return out;
}
function sigs(toks: Tok[], by: 'r' | 'c', only?: Set<string>): Map<number, Sig> {
  const out = new Map<number, Sig>();
  for (const t of toks) { if (only && !only.has(t.k)) continue; let s = out.get(t[by]); if (!s) { s = new Map(); out.set(t[by], s); } s.set(t.k, (s.get(t.k) || 0) + 1); }
  return out;
}
// τα κείμενα που τα έχει μία μόνο γραμμή (ή στήλη) και είναι λέξη (3 γράμματα και πάνω): ένας τύπος, ένας αριθμός, μια ώρα ή ένα «3ο» δεν είναι ποτέ ταυτότητα
// (το «3ο» μπορεί να υπάρχει μία φορά στο παλιό φύλλο και αύριο να είναι η τρίτη γραμμή άλλης υπηρεσίας)
const WORD = /\p{L}[^\p{L}]*\p{L}[^\p{L}]*\p{L}/u;
function uniqueOf(toks: Tok[], by: 'r' | 'c'): Set<string> {
  const at = new Map<string, Set<number>>();
  for (const t of toks) { const l = at.get(t.k); if (l) l.add(t[by]); else at.set(t.k, new Set([t[by]])); }
  return new Set([...at].filter(([k, l]) => WORD.test(k) && l.size === 1).map(([k]) => k));
}
const W = (k: string): number => (LETTER.test(k) ? 2 : 1);   // μια λέξη μετρά διπλά από έναν αριθμό ή μια ώρα
const weight = (s: Sig): number => { let n = 0; for (const [k, v] of s) n += W(k) * v; return n; };
function common(a: Sig, b: Sig): number { let n = 0; for (const [k, v] of a) { const u = b.get(k); if (u) n += W(k) * Math.min(v, u); } return n; }
const NEED = 0.6;        // μια γραμμή βρίσκεται ξανά όταν το νέο αρχείο έχει τουλάχιστον τα 6/10 των κειμένων της (το νέο μπορεί να έχει και χθεσινά ονόματα)
const MAX_PAIRS = 4e6;   // πάνω από αυτό το φύλλο είναι πολύ μεγάλο για σύγκριση: τίποτα δεν μεταφέρεται
// Το καλύτερο ταίριασμα που κρατά τη σειρά (παλιά γραμμή → νέα γραμμή). Σε ισοπαλία ταιριάζει η πρώτη με την πρώτη.
// whole: όλα τα κείμενα κάθε παλιάς γραμμής· όταν δίνεται, το a λέει ΑΝ δύο γραμμές ταιριάζουν και το whole πόσο καλά (μια γραμμή με τη λέξη της ΚΑΙ τα διπλανά της κείμενα κερδίζει)
function matchLines(a: Map<number, Sig>, b: Map<number, Sig>, whole?: Map<number, Sig>): Map<number, number> {
  const ai = [...a.keys()].sort((x, y) => x - y), bj = [...b.keys()].sort((x, y) => x - y); const n = ai.length, m = bj.length; const out = new Map<number, number>();
  if (!n || !m || n * m > MAX_PAIRS) return out;
  const sc = new Int32Array(n * m); const f = new Int32Array((n + 1) * (m + 1));
  for (let i = 0; i < n; i++) { const s = a.get(ai[i])!; const w = whole?.get(ai[i]); const need = weight(s) * NEED; for (let j = 0; j < m; j++) { const v = common(s, b.get(bj[j])!); if (v > 0 && v >= need) sc[i * m + j] = w ? common(w, b.get(bj[j])!) : v; } }
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    const v = sc[i * m + j]; f[i * (m + 1) + j] = Math.max(f[(i + 1) * (m + 1) + j], f[i * (m + 1) + j + 1], v ? v + f[(i + 1) * (m + 1) + j + 1] : 0);
  }
  for (let i = 0, j = 0; i < n && j < m;) {
    const v = sc[i * m + j]; const best = f[i * (m + 1) + j];
    if (v && best === v + f[(i + 1) * (m + 1) + j + 1]) { out.set(ai[i], bj[j]); i++; j++; } else if (best === f[(i + 1) * (m + 1) + j]) i++; else j++;
  }
  return out;
}
// Οι γραμμές χωρίς κανένα κείμενο, μία μία κάτω από κάθε ταιριασμένη γραμμή, ώσπου να βρεθεί γραμμή με κείμενο που δεν ταίριαξε (text: η απόσταση δεν είναι πια
// βέβαιη), η επόμενη ταιριασμένη γραμμή, ή νέα γραμμή που δεν είναι ελεύθερη (free). Πάνω από την πρώτη ταιριασμένη γραμμή μετρούν από αυτήν προς τα πάνω.
function follow(last: number, hit: Map<number, number>, text: (i: number) => boolean, free: (i: number, t: number) => boolean): Map<number, number> {
  const out = new Map<number, number>(); const anchors = [...hit.keys()].sort((x, y) => x - y); if (!anchors.length) return out;
  anchors.forEach((a, n) => {
    const A = hit.get(a)!; const stopOld = n + 1 < anchors.length ? anchors[n + 1] : last + 1; const stopNew = n + 1 < anchors.length ? hit.get(anchors[n + 1])! : Infinity;
    for (let k = a + 1; k < stopOld; k++) { const t = A + (k - a); if (text(k) || t >= stopNew || !free(k, t)) break; out.set(k, t); }
  });
  const a0 = anchors[0], A0 = hit.get(a0)!;
  for (let k = a0 - 1; k >= 1; k--) { const t = A0 - (a0 - k); if (text(k) || t < 1 || !free(k, t)) break; out.set(k, t); }
  return out;
}
const join = (a: Map<number, number>, b: Map<number, number>): Map<number, number> => new Map([...a, ...b]);
const pick = (m: Map<number, Sig>, keys: number[]): Map<number, Sig> => new Map(keys.map(k => [k, m.get(k)!]));
function group<T extends { r: number; c: number }>(cells: T[], by: 'r' | 'c'): Map<number, T[]> {
  const out = new Map<number, T[]>();
  for (const x of cells) { const l = out.get(x[by]); if (l) l.push(x); else out.set(x[by], [x]); }
  return out;
}
// Οι γραμμές (by 'r') ή οι στήλες (by 'c'): solve(null) = πού ΘΑ πήγαινε κάθε μία, χωρίς τους ελέγχους που θέλουν την άλλη διάσταση·
// solve(across) = η τελική αντιστοίχιση, με across = πού πηγαίνουν οι στήλες (για τις γραμμές) ή οι γραμμές (για τις στήλες)
function lines(by: 'r' | 'c', tOld: Tok[], tNew: Tok[], data: { r: number; c: number }[]) {
  const other = by === 'r' ? 'c' : 'r';
  const all = sigs(tOld, by), uniq = sigs(tOld, by, uniqueOf(tOld, by)), neu = sigs(tNew, by); const hit = matchLines(uniq, neu, all);
  const words = new Set(tOld.map(t => t.k)); const mine = group(data, by), cells = group(tNew, by);
  const last = Math.max(0, ...all.keys(), ...data.map(x => x[by])), lastNew = Math.max(0, ...neu.keys());
  const solve = (across: Map<number, number> | null): Map<number, number> => {
    const got = new Map(hit); const marks = [...hit.keys()].sort((x, y) => x - y);
    const bounds: [number, number][] = [[0, 0], ...marks.map((a): [number, number] => [a, hit.get(a)!]), [last + 1, Infinity]];
    for (let i = 0; i + 1 < bounds.length; i++) {
      const [a, A] = bounds[i], [b, B] = bounds[i + 1]; const olds: number[] = [];
      for (let k = a + 1; k < b && !uniq.has(k); k++) if (all.has(k)) olds.push(k);
      if (!olds.length) continue;
      let end = Math.min(B, lastNew + 1);
      if (across) {
        const ok = new Set<number | undefined>(); for (let k = Math.max(a, 1); k < b; k++) for (const d of mine.get(k) || []) ok.add(across.get(d[other]));
        for (let t = A + 1; t < end; t++) if ((cells.get(t) || []).some(x => LETTER.test(x.k) && !words.has(x.k) && !ok.has(x[other]))) { end = t; break; }
      }
      const news: number[] = []; for (let t = A + 1; t < end; t++) if (neu.has(t)) news.push(t);
      for (const [k, t] of matchLines(pick(all, olds), pick(neu, news))) got.set(k, t);
    }
    const free = (i: number, t: number): boolean => { if (!across) return true; const ok = new Set((mine.get(i) || []).map(d => across.get(d[other]))); return (cells.get(t) || []).every(x => ok.has(x[other])); };
    return join(got, follow(last, got, i => all.has(i), free));
  };
  return { solve, neu };
}
// γραμμή → γραμμή και στήλη → στήλη ανάμεσα στα δύο ΑΡΧΕΙΑ (πριν από τις αλλαγές γραμμών του χάρτη)
function alignSheets(old: MoveSheet, now: MoveSheet, data: { r: number; c: number }[]): { R: Map<number, number>; C: Map<number, number>; newR: number[]; newC: number[] } {
  const tOld = tokens(old, new Set(data.map(x => rcRef(x.r, x.c)))), tNew = tokens(now, new Set());
  const rows = lines('r', tOld, tNew, data), cols = lines('c', tOld, tNew, data);
  const R = rows.solve(cols.solve(null)), C = cols.solve(rows.solve(null));
  const gotR = new Set(R.values()), gotC = new Set(C.values());
  return { R, C, newR: [...rows.neu.keys()].filter(r => !gotR.has(r)).sort((x, y) => x - y), newC: [...cols.neu.keys()].filter(c => !gotC.has(c)).sort((x, y) => x - y) };
}

// ---- το σχέδιο: πού πηγαίνει κάθε κελί και πώς γράφονται οι αλλαγές γραμμών για το νέο αρχείο
export interface MovePlan {
  ops: RowOp[];        // οι αλλαγές γραμμών για το νέο αρχείο
  opsLost: number;     // πόσες αλλαγές γραμμών δεν ξαναγράφτηκαν (οι γραμμές τους δεν βρέθηκαν)
  at: (ref: string) => string | null;   // κελί του παλιού εντύπου (μετά τις αλλαγές του) → κελί του νέου (μετά τις δικές του)· null = δεν βρέθηκε
  rows: number[];      // γραμμές του νέου εντύπου με κείμενο που δεν υπήρχαν ή άλλαξαν
  cols: number[];      // το ίδιο για στήλες
}
// keep: πόσες από τις αλλαγές γραμμών να ξαναγραφτούν το πολύ (όταν το νέο αρχείο δεν τις δέχεται, το main ξαναζητά το σχέδιο χωρίς αυτές)
export function movePlan(old: MoveSheet, now: MoveSheet, m: Pick<CellMap, 'slots' | 'ops'>, keep = Infinity): MovePlan {
  const al = alignSheets(old, now, dataCells(old, m)); const ops = m.ops || [];
  // lo / ln: οι γραμμές του παλιού και του νέου εντύπου όπως αλλάζουν με κάθε αλλαγή· co / cn: το ίδιο για τις στήλες
  const lo = idsTo(oldCount(old, m, 'r')); let ln = idsTo(Math.max(maxLine(now, 'r'), ...al.R.values(), 0) + 1);
  const co = idsTo(oldCount(old, m, 'c')); let cn = idsTo(Math.max(maxLine(now, 'c'), ...al.C.values(), 0) + 1);
  const imgR = (id: number): number | undefined => (id > 0 ? al.R.get(id) : id), imgC = (id: number): number | undefined => (id > 0 ? al.C.get(id) : id);
  const spot = (ref: string): string | null => {
    const a = refRC(ref); const ri = lo[a.r - 1], ci = co[a.c - 1]; const rn = ri == null ? undefined : imgR(ri), cx = ci == null ? undefined : imgC(ci);
    const r = rn == null ? 0 : ln.indexOf(rn) + 1, c = cx == null ? 0 : cn.indexOf(cx) + 1;
    return r && c ? rcRef(r, c) : null;
  };
  const out: RowOp[] = []; let live = true; let next = 0;
  // ordered: κάθε αλλαγή μετρά τις γραμμές όπως είναι μετά τις προηγούμενες
  for (const [k, op] of ops.entries()) {
    const rows = op.t !== 'col'; const x = (rows ? rowsOp(op) : colsOp(op)) as Lines; const mine = rows ? lo : co, theirs = rows ? ln : cn;
    const ids = mine.slice(x.r - 1, x.r - 1 + x.n); const made = x.t === 'copy' ? ids.map(() => --next) : [];
    const t = live && k < keep ? opFor(x, ids, mine, theirs, rows ? imgR : imgC) : null;
    runOp(mine, x, made);
    if (!t) { live = false; continue; }
    if (op.t === 'del' || op.t === 'copy') { out.push(t); runOp(theirs, t, made); continue; }
    // νέα γραμμή / στήλη: μένει ακριβώς δίπλα στις δικές της, και τα κείμενά της πάνε στα ίδια κελιά της
    const keepN = [...ln], keepC = [...cn];
    const near = t.t === 'copy' && t.to === t.r + t.n - 1; if (near) runOp(theirs, t, made);
    const put = near ? (op.put || []).map(([ref, text]): [string, string] | null => { const to = spot(ref); return to ? [to, text] : null; }) : [null];
    if (put.some(p => !p)) { ln = keepN; cn = keepC; live = false; continue; }
    const texts = put.length ? { put: put as [string, string][] } : {};
    out.push(op.t === 'row' ? { t: 'row', r: t.r, n: t.n, ...texts } : { t: 'col', c: t.r, n: t.n, ...texts });
  }
  const whereR = new Map(ln.map((id, i) => [id, i + 1])), whereC = new Map(cn.map((id, i) => [id, i + 1]));
  return { ops: out, opsLost: ops.length - out.length, at: spot, rows: al.newR.map(r => whereR.get(r)).filter((r): r is number => !!r), cols: al.newC.map(c => whereC.get(c)).filter((c): c is number => !!c) };
}
// μια αλλαγή γραμμών για τις γραμμές του νέου αρχείου· null = οι γραμμές της δεν βρέθηκαν όλες, ή δεν είναι πια η μία κάτω από την άλλη
function opFor(op: Lines, ids: number[], lo: number[], ln: number[], img: (id: number) => number | undefined): Lines | null {
  const want = ids.map(img); if (!want.length || want.length !== op.n || want.some(x => x == null)) return null;
  const p = ln.indexOf(want[0] as number); if (p < 0 || want.some((x, i) => ln[p + i] !== x)) return null;
  if (op.t === 'del') return { t: 'del', r: p + 1, n: op.n };
  let to = 0;
  if (op.to > 0) { const id = lo[op.to - 1]; const nid = id == null ? undefined : img(id); to = nid == null ? 0 : ln.indexOf(nid) + 1; if (!to) return null; }
  return to < p + 1 || to >= p + op.n ? { t: 'copy', r: p + 1, n: op.n, to } : null;
}

// ---- ο χάρτης για το νέο αρχείο
export interface MoveRes {
  map: CellMap;                          // πάντα done: false
  same: number;                          // κελιά στην ίδια θέση
  moved: string[];                       // κελιά που βρέθηκαν σε άλλη θέση (η νέα τους θέση)
  lost: { ref: string; slot: MapSlot }[];   // κελιά που δεν βρέθηκαν (η παλιά τους θέση)
  heads: string[];                       // ΗΚΑΙ: τα κείμενα των επικεφαλίδων που δεν βρέθηκαν
}
const ruleOf = (x: MapSlot): string => JSON.stringify({ ...x, ref: '', sheet: '' });
const sameRule = (a: MapSlot, b: MapSlot): boolean => (a.t === 'count' && b.t === 'count' ? JSON.stringify([a.row, a.col]) === JSON.stringify([b.row, b.col]) : ruleOf(a) === ruleOf(b));
/**
 * @param old το παλιό φύλλο όπως είναι στο αντίγραφο (πριν από τις αλλαγές γραμμών)
 * @param now το νέο φύλλο ΜΕΤΑ τις αλλαγές γραμμών του σχεδίου (plan.ops)
 * @param oldNow το παλιό φύλλο ΜΕΤΑ τις αλλαγές γραμμών του χάρτη (ΗΚΑΙ με νέες γραμμές ή στήλες: οι επικεφαλίδες της μετρούν αυτές τις θέσεις)· χωρίς αυτό = old
 * @param gone άλλα φύλλα του αρχείου που άλλαξαν ή λείπουν (βήμα 5): τα κελιά του χάρτη εκεί δεν μεταφέρονται, ο χρήστης τα λέει ξανά
 */
export function moveMap(m: CellMap, plan: MovePlan, old: MoveSheet, now: MoveSheet, hash: string, oldNow: MoveSheet = old, gone: ReadonlySet<string> = new Set()): MoveRes {
  const bad = new Set([...now.fx, ...(now.kids || [])]);   // κελί με τύπο ή μέσα σε ένωση δεν γράφεται ποτέ
  const go = (ref: string): string | null => { const t = plan.at(ref); return t && !bad.has(t) ? t : null; };
  const other = m.slots.filter(x => x.sheet && !gone.has(x.sheet)); let slots: MapSlot[]; let heads: MapHead[] = []; const headsLost: string[] = [];
  if (m.kind === 'hkai') {
    const d = hkDraftOf(m, oldNow);
    for (const h of d.heads) { const t = plan.at(h.ref); const was = norm(oldNow.texts[h.ref]); if (t && was && norm(now.texts[t]) === was) heads.push({ ...h, ref: t }); else headsLost.push(oldNow.texts[h.ref] || h.ref); }
    const own = d.own.map(x => { const t = go(x.ref); return t && !(x.t === 'count' && isLabel(now.texts[t])) ? { ...x, ref: t } : null; }).filter((x): x is MapSlot => !!x);
    slots = hkSlots({ heads, own, off: d.off.map(ref => plan.at(ref)).filter((x): x is string => !!x), skip: d.skip, zero: d.zero }, now);
  } else {
    heads = m.heads || [];
    slots = plainSlots(m).map(x => { const t = go(x.ref); return t ? { ...x, ref: t } : null; }).filter((x): x is MapSlot => !!x);
  }
  const by = new Map(slots.map(x => [x.ref, x])); let same = 0; const moved: string[] = []; const lost: MoveRes['lost'] = [];
  for (const x of plainSlots(m)) {
    const t = plan.at(x.ref); const y = t ? by.get(t) : undefined;
    if (!t || !y || !sameRule(x, y)) lost.push({ ref: x.ref, slot: x }); else if (t === x.ref) same++; else moved.push(t);
  }
  for (const x of m.slots) if (x.sheet && gone.has(x.sheet)) lost.push({ ref: x.ref + ' («' + x.sheet + '»)', slot: x });
  const all = [...slots, ...other]; const grow = liveGrow(m.grow, all);
  const map: CellMap = { id: m.id, kind: m.kind, ...(m.phase ? { phase: m.phase } : {}), name: m.name, sheet: m.sheet, hash, done: false, slots: all,
    ...(m.skip?.length ? { skip: m.skip } : {}), ...(plan.ops.length ? { ops: plan.ops } : {}), ...(heads.length ? { heads } : {}), ...(grow.length ? { grow } : {}) };
  return { map, same: same + other.length, moved, lost, heads: headsLost };
}
