// «Πρόσθεσε στο έντυπο…» της ΗΚΑΙ άλλης μονάδας (βήμα 4β του «Χάρτη προτύπου», shared/cellMap.ts RowOp «row» / «col»): νέα γραμμή κάτω από μια γραμμή του
// εντύπου (νέος βαθμός) ή νέα στήλη δεξιά από μια στήλη (νέα κατάσταση), ίδια με αυτήν. Γίνεται στο βιβλίο που είναι στη μνήμη, πριν γραφτούν τα κελιά του χάρτη·
// το αρχείο της μονάδας στον δίσκο δεν αλλάζει ποτέ (main/cellEdit.ts applyRowOps το καλεί, μαζί με τις αλλαγές γραμμών των Υπηρεσιών).
//   Η νέα γραμμή (στήλη) παίρνει: μορφή, ύψος / πλάτος, ενώσεις και τους τύπους της παλιάς γραμμένους για τη νέα θέση (ownRefs). Κείμενα και αριθμοί δεν αντιγράφονται.
//   Οι τύποι του φύλλου που μετρούν την παλιά γραμμή (στήλη) μετρούν και τη νέα (takeIn): περιοχή που τελειώνει στην παλιά φτάνει ως τη νέα (SUM(C5:C9) → SUM(C5:C10)),
//   και όρος αθροίσματος παίρνει δίπλα του τον νέο (C5+C9 → C5+C9+C10, B5-E5 → B5-E5-F5). Περιοχή που περνά πάνω από τη νέα θέση μεγαλώνει μόνη της (xlsx.ts).
//   Τύπος που δείχνει μόνο ένα κελί της παλιάς («=C9») δεν μετρά: μένει όπως είναι, με σημείωση.
//   Ό,τι δεν είναι άθροισμα (C9*2, IF(C9>0…), VLOOKUP(C9…)) δεν αλλάζει: το κελί του γυρίζει στις σημειώσεις και η οθόνη «Χάρτης…» το λέει στον χρήστη.
// Μόνο τύποι του ίδιου φύλλου. Οι κοινοί τύποι του φύλλου (σύρσιμο στο Excel) γίνονται πρώτα απλοί, ώστε κάθε κελί να έχει τον δικό του τύπο.
import { colName, unesc, type Sheet, type Workbook } from './xlsx';
import type { RowOp } from '../shared/cellMap';

export type GrowOp = RowOp & { t: 'row' | 'col' };
type Dim = 'r' | 'c';
interface End { ac: string; c: number; ar: string; r: number }
interface Hit { i: number; j: number; q: string; a: End; b: End | null }

const REF = /(?<![\p{L}\p{N}_.$])((?:'(?:[^']|'')+'|[\p{L}\p{N}_.]+)!)?(\$?)([A-Z]{1,3})(\$?)(\d+)(?::(\$?)([A-Z]{1,3})(\$?)(\d+))?(?![\p{L}\p{N}_(!])/gu;
const colNo = (c: string) => c.split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0);
const endText = (e: End) => e.ac + colName(e.c) + e.ar + e.r;
const hitText = (h: Hit) => h.q + endText(h.a) + (h.b ? ':' + endText(h.b) : '');
const sheetOf = (q: string) => (q.startsWith("'") ? q.slice(1, -2).replace(/''/g, "'") : q.slice(0, -1)).toLowerCase();
const line = (e: End, d: Dim) => (d === 'r' ? e.r : e.c);
const fixed = (e: End, d: Dim) => (d === 'r' ? e.ar : e.ac) === '$';
const moved = (e: End, d: Dim, n: number): End => (d === 'r' ? { ...e, r: e.r + n } : { ...e, c: e.c + n });
const okEnd = (e: End) => e.r >= 1 && e.r <= 1048576 && e.c >= 1 && e.c <= 16384;

// Κάθε αναφορά κελιού ή περιοχής ενός τύπου (όχι μέσα σε κείμενο με εισαγωγικά): fn δίνει το νέο κείμενό της, ή null = μένει όπως είναι
function mapRefs(f: string, fn: (h: Hit) => string | null): string {
  let at = 0;
  return f.split(/("(?:[^"]|"")*")/).map((part, k) => {
    const base = at; at += part.length; if (k % 2) return part;
    return part.replace(REF, (m: string, q: string | undefined, ac: string, c: string, ar: string, r: string, bc: string | undefined, c2: string | undefined, br: string | undefined, r2: string | undefined, i: number) => {
      const a: End = { ac, c: colNo(c), ar, r: Number(r) }; const b: End | null = c2 ? { ac: bc || '', c: colNo(c2), ar: br || '', r: Number(r2) } : null;
      return fn({ i: base + i, j: base + i + m.length, q: q || '', a, b }) ?? m;
    });
  }).join('');
}
/** Ο τύπος όπως τον γράφει το Excel όταν το κελί του πάει dr γραμμές κάτω και dc στήλες δεξιά (οι αναφορές με $ μένουν). null = θα έβγαινε έξω από το φύλλο. */
export function shiftAll(f: string, dr: number, dc: number): string | null {
  let bad = false;
  const mv = (e: End): End => { const x = { ...e, r: e.ar ? e.r : e.r + dr, c: e.ac ? e.c : e.c + dc }; if (!okEnd(x)) bad = true; return x; };
  const out = mapRefs(f, h => hitText({ ...h, a: mv(h.a), b: h.b ? mv(h.b) : null }));
  return bad ? null : out;
}
/**
 * Ο τύπος ενός κελιού της παλιάς γραμμής (στήλης) για το νέο κελί: όσες αναφορές δείχνουν στις παλιές γραμμές first…first+n-1 δείχνουν στις νέες (n πιο κάτω / δεξιά),
 * οι άλλες μένουν. other: ο τύπος διαβάζει και άλλες γραμμές (στήλες) χωρίς $, οπότε ο χρήστης πρέπει να τον δει.
 */
export function ownRefs(f: string, d: Dim, first: number, n: number, sheet: string): { f: string; other: boolean } {
  let other = false; const name = sheet.toLowerCase(); const mine = (e: End) => line(e, d) >= first && line(e, d) < first + n;
  const mv = (e: End): End => { if (fixed(e, d)) return e; if (mine(e)) return moved(e, d, n); other = true; return e; };
  const out = mapRefs(f, h => (h.q && sheetOf(h.q) !== name ? null : hitText({ ...h, a: mv(h.a), b: h.b ? mv(h.b) : null })));
  return { f: out, other };
}
// συναρτήσεις μέσα στις οποίες ένας όρος «C9» μπορεί να γίνει «C9+C10» χωρίς να αλλάξει το νόημα
const SUM_LIKE = new Set(['', 'SUM', 'ABS', 'INT', 'ROUND', 'ROUNDUP', 'ROUNDDOWN', 'IFERROR', 'N']);
// ο τύπος με κενά στη θέση των κειμένων και των ονομάτων φύλλων, για να μετρηθούν οι παρενθέσεις
const masked = (f: string): string => f.replace(/"(?:[^"]|"")*"|'(?:[^']|'')+'/g, x => ' '.repeat(x.length));
// η αναφορά στη θέση i…j είναι όρος αθροίσματος: πριν και μετά έχει μόνο + - ( ) , ; και κάθε συνάρτηση γύρω της είναι άθροισμα
function isTerm(mask: string, i: number, j: number): boolean {
  const prev = mask.slice(0, i).trimEnd().slice(-1), next = mask.slice(j).trimStart().slice(0, 1);
  if (!['', '+', '-', '(', ',', ';'].includes(prev) || !['', '+', '-', ')', ',', ';'].includes(next)) return false;
  const open: string[] = [];
  for (let k = 0; k < i; k++) {
    if (mask[k] === '(') open.push((/([\p{L}\p{N}_.]+)\s*$/u.exec(mask.slice(0, k)) || ['', ''])[1].toUpperCase()); else if (mask[k] === ')') open.pop();
  }
  return open.every(x => SUM_LIKE.has(x));
}
/**
 * Ο τύπος ενός κελιού ΕΞΩ από τις παλιές και τις νέες γραμμές (στήλες), αφού μπήκαν οι νέες: μετρά και τις νέες όπου μετρούσε τις παλιές first…first+n-1.
 * left: έχει αναφορά στις παλιές που δεν είναι όρος αθροίσματος και έμεινε όπως ήταν.
 */
export function takeIn(f: string, d: Dim, first: number, n: number, sheet: string): { f: string; left: boolean } {
  const last = first + n - 1; const name = sheet.toLowerCase(); const mask = masked(f); let left = false;
  const out = mapRefs(f, h => {
    if (h.q && sheetOf(h.q) !== name) return null;
    if (h.b) {
      const hi = line(h.b, d) >= line(h.a, d) ? 'b' : 'a'; if (line(h[hi] as End, d) !== last) return null;
      return hitText({ ...h, [hi]: moved(h[hi] as End, d, n) });
    }
    if (line(h.a, d) < first || line(h.a, d) > last) return null;
    // «=C9» μόνο του δείχνει ένα κελί, δεν μετρά: μένει όπως είναι και ο χρήστης το βλέπει
    const alone = ['', '+', '-'].includes((mask.slice(0, h.i) + mask.slice(h.j)).replace(/[\s()]/g, ''));
    if (alone || !isTerm(mask, h.i, h.j)) { left = true; return null; }
    const minus = mask.slice(0, h.i).trimEnd().slice(-1) === '-';
    return hitText(h) + (minus ? '-' : '+') + hitText({ ...h, a: moved(h.a, d, n) });
  });
  return { f: out, left };
}

// ---- στο φύλλο
const F_RE = /<f(\s[^>]*)?(?:\/>|>([\s\S]*?)<\/f>)/;
interface Fx { r: number; c: number; attrs: string; f: string }
const formulas = (ws: Sheet): Fx[] => { const out: Fx[] = []; for (const x of ws.cells()) { const m = x.inner.includes('<f') ? F_RE.exec(x.inner) : null; if (m) out.push({ r: x.r, c: x.c, attrs: m[1] || '', f: unesc(m[2] || '') }); } return out; };
const isArray = (x: Fx) => /\st="(array|dataTable)"/.test(x.attrs);
// Οι κοινοί τύποι του φύλλου γίνονται απλοί: κάθε κελί παίρνει τον τύπο του πρώτου κελιού γραμμένο για τη δική του θέση (ό,τι υπολογίζει το Excel από μόνο του)
function unshare(ws: Sheet): void {
  const all = formulas(ws).filter(x => /\st="shared"/.test(x.attrs)); if (!all.length) return;
  const si = (x: Fx) => (/\ssi="(\d+)"/.exec(x.attrs) || ['', ''])[1];
  const first = new Map<string, Fx>(); for (const x of all) if (x.f && !first.has(si(x))) first.set(si(x), x);
  for (const x of all) {
    const m = first.get(si(x)); const f = x.f || (m ? shiftAll(m.f, x.r - m.r, x.c - m.c) : null);
    if (f == null) throw new Error('Το κελί ' + colName(x.c) + x.r + ' έχει κοινό τύπο που δεν διαβάζεται.');
    ws.reFormula(colName(x.c) + x.r, f);
  }
}
const refOf = (x: { r: number; c: number }) => colName(x.c) + x.r;
/**
 * Εκτελεί μια «νέα γραμμή» ή «νέα στήλη» στο φύλλο.
 * @param down μόνο για νέα γραμμή: οι τύποι της παλιάς γραμμής γράφονται στη νέα όπως το «γέμισμα προς τα κάτω» του Excel (κάθε αναφορά χωρίς $ μία γραμμή πιο κάτω,
 *   π.χ. =A9+1 → =A10+1). Έτσι μεγαλώνει μια λίστα ονομάτων στην εξαγωγή (cellListGrow.ts)· χωρίς αυτό ισχύει ο κανόνας της «νέας γραμμής» της ΗΚΑΙ (ownRefs).
 * @returns τα κελιά με τύπο που ο χρήστης πρέπει να δει (θέσεις μετά την αλλαγή)
 * @throws Error με μήνυμα για τον χρήστη όταν η αλλαγή δεν γίνεται (το cellEdit.ts το κάνει RowOpError)
 */
export function growLines(ws: Sheet, wb: Workbook, op: GrowOp, down = false): string[] {
  const d: Dim = op.t === 'row' ? 'r' : 'c'; const first = op.t === 'row' ? op.r : op.c; const n = op.n; const last = first + n - 1;
  const what = d === 'r' ? (n === 1 ? 'Η γραμμή ' + first : 'Οι γραμμές ' + first + '–' + last) : n === 1 ? 'Η στήλη ' + colName(first) : 'Οι στήλες ' + colName(first) + '–' + colName(last);
  if (last > (d === 'r' ? ws.lastRow() : ws.lastCol())) throw new Error(what + ' δεν υπάρχ' + (n === 1 ? 'ει' : 'ουν') + ' στο φύλλο.');
  unshare(ws);
  const lo = (m: { r1: number; c1: number }) => (d === 'r' ? m.r1 : m.c1), hi = (m: { r2: number; c2: number }) => (d === 'r' ? m.r2 : m.c2);
  const inside = ws.merges().filter(m => lo(m) >= first && hi(m) <= last), grow = ws.merges().filter(m => lo(m) < first && hi(m) === last);
  const src = [...ws.cells()].filter(x => (d === 'r' ? x.r : x.c) >= first && (d === 'r' ? x.r : x.c) <= last).map(x => ({ r: x.r, c: x.c, s: x.s }));
  if (d === 'r') {
    ws.insertRows(last, n, first, wb);
    for (let i = 0; i < n; i++) ws.copyLook(first + i, last + 1 + i);
  } else {
    const widths = Array.from({ length: n }, (_, i) => ws.colWidth(first + i));
    if (!ws.insertCols(last, n, first, wb)) throw new Error('Το φύλλο έχει πίνακα του Excel: η εφαρμογή δεν βάζει νέα στήλη.');
    for (const x of src) if (x.s != null) ws.setStyle(colName(x.c + n) + x.r, x.s);
    widths.forEach((w, i) => { if (i > 0) ws.setColWidth(last + 1 + i, w); });
  }
  // ενώσεις: όσες έφερε το πρότυπο της πρώτης γραμμής (στήλης) φεύγουν και μπαίνουν οι ίδιες με των παλιών· όσες τελείωναν στην παλιά φτάνουν ως τη νέα
  for (const m of ws.merges().filter(x => lo(x) > last && hi(x) <= last + n)) ws.removeMerge(m);
  const mergeRef = (m: { r1: number; c1: number; r2: number; c2: number }, a: number, b: number) => (d === 'r' ? colName(m.c1) + (m.r1 + a) + ':' + colName(m.c2) + (m.r2 + b) : colName(m.c1 + a) + m.r1 + ':' + colName(m.c2 + b) + m.r2);
  for (const m of grow) { ws.removeMerge(m); ws.addMerge(mergeRef(m, 0, n)); }
  for (const m of inside) ws.addMerge(mergeRef(m, n, n));
  // τύποι: πρώτα όσοι είναι έξω από τις παλιές γραμμές μετρούν και τις νέες, μετά οι τύποι των παλιών γράφονται για τις νέες
  const notes: string[] = []; const at = (x: { r: number; c: number }) => (d === 'r' ? x.r : x.c); const own = (x: { r: number; c: number }) => at(x) >= first && at(x) <= last;
  const all = formulas(ws).filter(x => at(x) <= last || at(x) > last + n);   // ό,τι έφερε η εισαγωγή στις νέες γραμμές δεν μετρά: οι τύποι τους γράφονται πιο κάτω
  for (const x of all) {
    if (own(x)) continue; if (isArray(x)) { if (takeIn(x.f, d, first, n, ws.name).f !== x.f) notes.push(refOf(x)); continue; }
    const t = takeIn(x.f, d, first, n, ws.name); if (t.f !== x.f) ws.reFormula(refOf(x), t.f); if (t.left) notes.push(refOf(x));
  }
  for (const x of all) {
    if (!own(x)) continue; const to = d === 'r' ? { r: x.r + n, c: x.c } : { r: x.r, c: x.c + n };
    if (isArray(x)) { notes.push(refOf(to)); continue; }
    if (down && d === 'r') { const f = shiftAll(x.f, n, 0); if (f == null) notes.push(refOf(to)); else ws.setFormula(refOf(to), f); continue; }
    const t = ownRefs(x.f, d, first, n, ws.name); ws.setFormula(refOf(to), t.f); if (t.other) notes.push(refOf(to));
  }
  for (const [ref, text] of op.put || []) {
    if (ws.formula(ref) != null) throw new Error('Το κελί ' + ref + ' της νέας ' + (d === 'r' ? 'γραμμής' : 'στήλης') + ' έχει τύπο: το κείμενο δεν μπαίνει εκεί.');
    ws.set(ref, text);
  }
  // η περιοχή εκτύπωσης που τελείωνε στην παλιά γραμμή (στήλη) πιάνει και τη νέα
  if (d === 'r') { if (wb.printLastRow(ws.name) === last) wb.printDownTo(ws.name, last + n); } else if (wb.printLastCol(ws.name) === last) wb.printWidenTo(ws.name, last + n);
  return notes;
}
