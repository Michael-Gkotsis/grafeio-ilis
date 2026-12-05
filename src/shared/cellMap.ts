// Χάρτης προτύπου (Michael, 4/12): για ένα έντυπο άλλης μονάδας η εφαρμογή κρατά ΤΙ μπαίνει σε ΚΑΘΕ κελί (settings.cellMaps).
// Ο χάρτης φτιάχνεται μία φορά· η εξαγωγή γράφει μόνο αυτά τα κελιά (main/cellFill.ts) και δεν διαβάζει ξανά τις λέξεις του εντύπου,
// οπότε η διάταξη (οριζόντια, κάθετα, δύο πίνακες, λέξεις της μονάδας) δεν παίζει ρόλο.
//   count = πλήθος ατόμων: γραμμές της ΗΚΑΙ (μία ή πολλές) × τι μετριέται, με τους κανόνες του hkRules.ts (ίδιοι αριθμοί με το hkaiCounts)·
//           σύνολο ολόκληρης ομάδας (κωλυόμενοι, απόντες) μετρά και τις δικές σου στήλες της ομάδας, και όσες προστέθηκαν μετά (liveCol)
//   seat  = το άτομο μιας θέσης υπηρεσίας της μέρας (guards[date][k]) και ποιο κομμάτι του γράφεται
//   text  = κείμενο του εντύπου που αλλάζει με τη μέρα (τίτλος «ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ {dateLong}»): οι λέξεις {date} {dateLong} {weekday} γίνονται η μέρα
//   list  = το i-οστό άτομο μιας λίστας ονομάτων (cellMapLists.ts): κατάσταση (st:NOS, st:APS…), εξοδούχοι / παραμένοντες της μέρας (out:OUT, out:STAY) ή θάλαμος
//           (room:3)· part = τι γράφει από το άτομο (βαθμός, όνομα, και από το βήμα 5: α/α, Ο/Σ, πατρώνυμο, θάλαμος, τηλέφωνο, ΑΣΜ, Σ.Ι., από, έως, παρατηρήσεις).
//           Τα κελιά με το ίδιο i είναι η γραμμή ενός ατόμου (μία στήλη για κάθε part).
//   back  = κάτι από την πίσω σελίδα της ΗΚΑΙ (βήμα 5γ, cellMapBack.ts): ενότητα μεταβολών (ένα κελί = όλες οι γραμμές, πολλά κελιά = μία γραμμή κειμένου στο
//           καθένα) ή μονό στοιχείο (Λ/Υ, Δ/Υ, φρουρές, οχήματα…). Η τιμή του βγαίνει στο main (cellBack.ts): το mapValues δεν το γράφει.
// kind = το έντυπο: 'services' (ένας χάρτης ανά φάση), 'hkai', και από το βήμα 5β 'outs' = το αρχείο Εξοδούχων της μονάδας (λίστες και κείμενα· χωρίς φάση).
// hash = sha1 του αρχείου για το οποίο φτιάχτηκε ο χάρτης: άλλο αρχείο (ή το ίδιο αλλαγμένο) δεν γεμίζει με αυτόν.
// done = ο χρήστης απάντησε για όλα· χάρτης που δεν είναι έτοιμος δεν γράφει τίποτα.
// skip = θέσεις υπηρεσίας που ο χρήστης είπε «δεν μπαίνει σε αυτό το έντυπο»: η εξαγωγή δεν προειδοποιεί για αυτές.
// ops  = αλλαγές γραμμών του εντύπου (βήμα 2γ: νέα υπηρεσία, νέα λίστα κατάστασης, υπηρεσία του εντύπου που η μονάδα δεν έχει). Γίνονται με τη σειρά στο
//        αντίγραφο που βγαίνει, ΠΡΙΝ γραφτούν τα κελιά (main/cellEdit.ts)· τα κελιά του χάρτη είναι οι θέσεις ΜΕΤΑ τις αλλαγές. Το αρχείο της μονάδας δεν αλλάζει ποτέ
//        και το hash μένει του αρχείου της. Κείμενο χωρίς γράμματα (text: '') = το κελί βγαίνει άδειο (σταθερό κείμενο του εντύπου που δεν ισχύει).
// grow = οι λίστες που παίρνουν νέες γραμμές όταν τα άτομα της μέρας είναι περισσότερα από τις γραμμές τους (βήμα 5): η εξαγωγή βάζει στο αντίγραφο που βγαίνει όσες
//        γραμμές λείπουν, ακριβώς κάτω από την τελευταία γραμμή της λίστας και ίδιες με αυτήν (main/cellListGrow.ts)· χωρίς αυτό η εξαγωγή λέει πόσοι δεν χώρεσαν.
// heads = οι επικεφαλίδες της ΗΚΑΙ που απάντησε ο χρήστης στην οθόνη «Χάρτης…» (βήμα 3, cellMapHk.ts): ποιους μετρά μια ετικέτα (who), ποια κατάσταση (col),
//        ή ότι δεν μετριέται (skip). Είναι μόνο για την οθόνη (προτείνει τα κελιά όπου διασταυρώνονται)· η εξαγωγή γράφει μόνο τα slots και δεν τις διαβάζει.
import { fullName, hkOn, type AppState, type Person, type Phase, type Settings } from './domain';
import { DOW_FULL, dmy, parseD, type ISODate } from './dates';
import { asColRule, asRowRule, HkEngine, liveCol, type ColRule, type RowRule } from './hkRules';
import { buildLexicon } from './lexicon';
import { hkColsOf, rankTxt } from './ranks';
import { hkaiClassify, seatMap } from './rules';
import { isBackItem, type BackItem } from './cellMapBack';
import { MORE_PARTS, isListState, isMorePart, listLabel, listRows, morePart, type ListRow, type MorePart } from './cellMapLists';

export const SEAT_PARTS = ['who', 'name', 'last', 'first', 'rank'] as const;   // who = βαθμός + ονοματεπώνυμο
export type SeatPart = typeof SEAT_PARTS[number];
// οι στήλες μιας λίστας ονομάτων: οι ίδιες και οι επιπλέον του βήματος 5 (cellMapLists.ts)
export const LIST_PARTS = [...SEAT_PARTS, ...MORE_PARTS] as const;
export type ListPart = SeatPart | MorePart;
const isSeatPart = (v: unknown): v is SeatPart => (SEAT_PARTS as readonly unknown[]).includes(v);
// στήλη με όνομα: αυτές μετρούν για το αν ένα άτομο έχει κελί
export const isListPart = (v: unknown): v is ListPart => isSeatPart(v) || isMorePart(v);
export const isNamePart = (p: ListPart): boolean => p === 'who' || p === 'name' || p === 'last' || p === 'first';
// ref: κελί «E10»· sheet: μόνο όταν το κελί είναι σε άλλο φύλλο από του χάρτη· zero: γράφει 0 αντί για κενό
export type MapSlot = { ref: string; sheet?: string } & (
  | { t: 'count'; row: RowRule; col: ColRule; zero?: boolean }
  | { t: 'seat'; k: string; part: SeatPart }
  | { t: 'text'; text: string }
  | { t: 'list'; state: string; i: number; part: ListPart }
  | { t: 'back'; item: BackItem; i: number });
// del = οι γραμμές r…r+n-1 (από 1) φεύγουν· copy = αντίγραφο των γραμμών r…r+n-1 (μορφή, ενώσεις, κείμενα) μπαίνει κάτω από τη γραμμή to
// (to: 0 = πάνω από την πρώτη γραμμή· όχι ανάμεσα στις γραμμές που αντιγράφονται). Κάθε αλλαγή μετρά τις γραμμές όπως είναι μετά τις προηγούμενες.
// row / col = «Πρόσθεσε στο έντυπο…» της ΗΚΑΙ (βήμα 4β): n νέες γραμμές ακριβώς κάτω από τις γραμμές r…r+n-1 (ή n νέες στήλες δεξιά από τις στήλες c…c+n-1),
// ίδιες με αυτές: μορφή, ενώσεις και οι τύποι τους γραμμένοι για τη νέα θέση. Κείμενα και αριθμοί ΔΕΝ αντιγράφονται. Οι τύποι του φύλλου που μετρούν την παλιά
// γραμμή (στήλη) μετρούν και τη νέα (main/cellGrow.ts). put = τα κείμενα που γράφει ο χρήστης στη νέα γραμμή (στήλη): κελί ΜΕΤΑ την αλλαγή → κείμενο (ο τίτλος της).
export type RowOp = { t: 'del'; r: number; n: number } | { t: 'copy'; r: number; n: number; to: number }
  | { t: 'row'; r: number; n: number; put?: [string, string][] } | { t: 'col'; c: number; n: number; put?: [string, string][] };
export const MAX_OPS = 60; export const MAX_OP_ROWS = 200; export const MAX_GROW = 8; export const MAX_PUT = 12; export const MAX_PUT_TEXT = 120;
export type MapHead = { ref: string } & ({ t: 'who'; row: RowRule } | { t: 'col'; col: ColRule } | { t: 'skip' });
export interface CellMap { id: string; kind: 'hkai' | 'services' | 'outs'; phase?: Phase; name: string; sheet: string; hash: string; done: boolean; slots: MapSlot[]; skip?: string[]; ops?: RowOp[]; heads?: MapHead[]; grow?: string[] }

const CELL_REF = /^[A-Z]{1,3}[1-9]\d{0,6}$/;
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
function asSlot(x: unknown): MapSlot | null {
  if (!isObj(x) || typeof x.ref !== 'string' || !CELL_REF.test(x.ref)) return null;
  const at = { ref: x.ref, ...(typeof x.sheet === 'string' && x.sheet ? { sheet: x.sheet } : {}) };
  if (x.t === 'count') { const row = asRowRule(x.row), col = asColRule(x.col); return row && col ? { ...at, t: 'count', row, col, ...(x.zero === true ? { zero: true } : {}) } : null; }
  if (x.t === 'seat') return typeof x.k === 'string' && x.k && isSeatPart(x.part) ? { ...at, t: 'seat', k: x.k, part: x.part } : null;
  if (x.t === 'text') return typeof x.text === 'string' ? { ...at, t: 'text', text: x.text.trim() ? x.text : '' } : null;
  if (x.t === 'list') return isListState(x.state) && Number.isInteger(x.i) && (x.i as number) >= 0 && isListPart(x.part) ? { ...at, t: 'list', state: x.state, i: x.i as number, part: x.part } : null;
  if (x.t === 'back') return isBackItem(x.item) && Number.isInteger(x.i) && (x.i as number) >= 0 ? { ...at, t: 'back', item: x.item, i: x.i as number } : null;
  return null;
}
// οι επικεφαλίδες όπως διαβάζονται: όποια δεν διαβάζεται φεύγει (δεν γράφουν τίποτα, άρα ο χάρτης μένει σε χρήση)
export function asHeads(x: unknown): MapHead[] {
  const out: MapHead[] = [];
  for (const h of Array.isArray(x) ? x as unknown[] : []) {
    if (!isObj(h) || typeof h.ref !== 'string' || !CELL_REF.test(h.ref) || out.some(y => y.ref === h.ref)) continue;
    if (h.t === 'skip') out.push({ ref: h.ref, t: 'skip' });
    else if (h.t === 'who') { const row = asRowRule(h.row); if (row) out.push({ ref: h.ref, t: 'who', row }); }
    else if (h.t === 'col') { const col = asColRule(h.col); if (col) out.push({ ref: h.ref, t: 'col', col }); }
  }
  return out;
}
const rowNum = (x: unknown, min: number, max: number): x is number => Number.isInteger(x) && (x as number) >= min && (x as number) <= max;
const colOf = (ref: string): number => (/^[A-Z]+/.exec(ref) || [''])[0].split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0);
// νέα γραμμή / στήλη: τα κείμενα (put) μπαίνουν μόνο σε κελιά της νέας γραμμής (στήλης), ένα ανά κελί
function asGrow(o: Record<string, unknown>): RowOp | null {
  const row = o.t === 'row'; const at = row ? o.r : o.c;
  if (!rowNum(at, 1, row ? 1048576 : 16384 - MAX_GROW) || !rowNum(o.n, 1, MAX_GROW)) return null;
  const put: [string, string][] = [];
  if (o.put != null) {
    if (!Array.isArray(o.put) || o.put.length > MAX_PUT) return null;
    for (const x of o.put as unknown[]) {
      if (!Array.isArray(x) || typeof x[0] !== 'string' || !CELL_REF.test(x[0]) || typeof x[1] !== 'string' || !x[1].trim() || x[1].length > MAX_PUT_TEXT || put.some(y => y[0] === x[0])) return null;
      const k = row ? Number(/\d+$/.exec(x[0])![0]) : colOf(x[0]); if (k <= at + o.n - 1 || k > at + 2 * o.n - 1) return null;
      put.push([x[0], x[1].trim()]);
    }
  }
  return row ? { t: 'row', r: at, n: o.n, ...(put.length ? { put } : {}) } : { t: 'col', c: at, n: o.n, ...(put.length ? { put } : {}) };
}
// Οι αλλαγές γραμμών όπως θα εκτελεστούν· null = έστω μία δεν διαβάζεται (τότε ο χάρτης δεν χρησιμοποιείται: τα κελιά του θα έπεφταν σε λάθος γραμμές)
export function asRowOps(x: unknown): RowOp[] | null {
  if (x == null) return []; if (!Array.isArray(x) || x.length > MAX_OPS) return null;
  const out: RowOp[] = [];
  for (const o of x as unknown[]) {
    if (isObj(o) && (o.t === 'row' || o.t === 'col')) { const g = asGrow(o); if (!g) return null; out.push(g); continue; }
    if (!isObj(o) || !rowNum(o.r, 1, 1048576) || !rowNum(o.n, 1, MAX_OP_ROWS)) return null;
    if (o.t === 'del') out.push({ t: 'del', r: o.r, n: o.n });
    else if (o.t === 'copy' && rowNum(o.to, 0, 1048576) && (o.to < o.r || o.to >= o.r + o.n - 1)) out.push({ t: 'copy', r: o.r, n: o.n, to: o.to });
    else return null;
  }
  return out;
}
// οι λίστες που παίρνουν νέες γραμμές: μόνο όσες διαβάζονται (μια λίστα που δεν διαβάζεται απλώς δεν μεγαλώνει: η εξαγωγή λέει πόσοι δεν χώρεσαν)
export const asGrowLists = (x: unknown): string[] => [...new Set((Array.isArray(x) ? x as unknown[] : []).filter(isListState))];
// Οι χάρτες των ρυθμίσεων, μόνο όσοι διαβάζονται ολόκληροι: χάρτης με έστω ένα χαλασμένο κελί (ή από νεότερη έκδοση) δεν χρησιμοποιείται καθόλου
export function cellMapsOf(st: Pick<Settings, 'cellMaps'>): CellMap[] {
  const out: CellMap[] = [];
  for (const m of Array.isArray(st.cellMaps) ? st.cellMaps as unknown[] : []) {
    if (!isObj(m) || typeof m.id !== 'string' || (m.kind !== 'hkai' && m.kind !== 'services' && m.kind !== 'outs') || typeof m.sheet !== 'string' || typeof m.hash !== 'string' || !m.hash || !Array.isArray(m.slots)) continue;
    const slots = m.slots.map(asSlot); if (slots.some(x => !x)) continue;
    const ops = asRowOps(m.ops); if (!ops) continue; const heads = asHeads(m.heads); const grow = asGrowLists(m.grow);
    out.push({ id: m.id, kind: m.kind, ...(typeof m.phase === 'string' ? { phase: m.phase } : {}), name: typeof m.name === 'string' ? m.name : '', sheet: m.sheet, hash: m.hash, done: m.done === true, slots: slots as MapSlot[], ...(Array.isArray(m.skip) && m.skip.length ? { skip: m.skip.filter((k): k is string => typeof k === 'string') } : {}), ...(ops.length ? { ops } : {}), ...(heads.length ? { heads } : {}), ...(grow.length ? { grow } : {}) });
  }
  return out;
}
// Ο χάρτης αυτού του αρχείου (hash) για το έντυπο· οι υπηρεσίες έχουν χάρτη ανά φάση (άλλες θέσεις)
export const cellMapFor = (st: Pick<Settings, 'cellMaps'>, kind: CellMap['kind'], hash: string, phase?: Phase): CellMap | null =>
  cellMapsOf(st).find(m => m.kind === kind && m.hash === hash && (kind !== 'services' || m.phase === phase)) || null;

export interface SlotValue { sheet: string; ref: string; value: string | number | null }   // null = το κελί αδειάζει
const partOf = (p: Person, part: SeatPart): string => part === 'who' ? (rankTxt(p) + ' ' + fullName(p)).trim() : part === 'name' ? fullName(p) : part === 'last' ? p.last : part === 'first' ? p.first : rankTxt(p);
// Οι λέξεις ενός κειμένου του χάρτη: {date} = 16/11/2026, {dateLong} = 16 ΝΟΕΜΒΡΙΟΥ 2026, {weekday} = ΔΕΥΤΕΡΑ
const MONTH_GEN = ['ΙΑΝΟΥΑΡΙΟΥ', 'ΦΕΒΡΟΥΑΡΙΟΥ', 'ΜΑΡΤΙΟΥ', 'ΑΠΡΙΛΙΟΥ', 'ΜΑΪΟΥ', 'ΙΟΥΝΙΟΥ', 'ΙΟΥΛΙΟΥ', 'ΑΥΓΟΥΣΤΟΥ', 'ΣΕΠΤΕΜΒΡΙΟΥ', 'ΟΚΤΩΒΡΙΟΥ', 'ΝΟΕΜΒΡΙΟΥ', 'ΔΕΚΕΜΒΡΙΟΥ'];
export const MAP_WORDS = ['{date}', '{dateLong}', '{weekday}'] as const;
export function mapText(text: string, d: ISODate): string {
  const x = parseD(d);
  return text.replace(/\{dateLong\}/g, x.getDate() + ' ' + MONTH_GEN[x.getMonth()] + ' ' + x.getFullYear()).replace(/\{date\}/g, dmy(d)).replace(/\{weekday\}/g, DOW_FULL[x.getDay()]);
}
// Ποιο άτομο μιας κατάστασης παίρνει κάθε κελί λίστας: η σειρά των αριθμών i που έχει η κατάσταση στον χάρτη, χωρίς κενά. Όταν ένα κελί της λίστας
// βγει από τον χάρτη ή σβηστεί η γραμμή του (i: 0, 2), το επόμενο κελί παίρνει το 2ο άτομο και όχι το 3ο: κανένα άτομο δεν χάνεται στη μέση.
export function listRank(slots: MapSlot[]): (x: { state: string; i: number }) => number {
  const by = new Map<string, number[]>();
  for (const x of slots) if (x.t === 'list') { const l = by.get(x.state) || []; if (!l.includes(x.i)) l.push(x.i); by.set(x.state, l); }
  for (const l of by.values()) l.sort((a, b) => a - b);
  return x => Math.max(0, (by.get(x.state) || []).indexOf(x.i));
}
// τι γράφει ένα κελί λίστας για το άτομο x, που είναι το n-οστό (από 0) της λίστας του
const listValue = (x: ListRow, part: ListPart, n: number): string | number | null => { const v = isMorePart(part) ? morePart(x, part, n) : partOf(x.p, part); return v === '' ? null : v; };
// Η τιμή κάθε κελιού του χάρτη για τη μέρα (όχι των κελιών της πίσω σελίδας της ΗΚΑΙ: αυτά τα δίνει το main, cellBack.ts)
export function mapValues(s: AppState, d: ISODate, m: CellMap): SlotValue[] {
  let eng: HkEngine | null = null;
  const engine = () => (eng ||= new HkEngine(hkaiClassify(s, d), buildLexicon({ lists: s.settings.lists }), hkOn(s.settings, 'prov') ? s.settings.hkai?.prov || {} : {}));
  const pm = seatMap(s); const g = s.guards[d] || {};
  const lists = new Map<string, ListRow[]>(); const who = (st: string) => { let v = lists.get(st); if (!v) { v = listRows(s, d, st); lists.set(st, v); } return v; };
  const rank = listRank(m.slots); const own = hkColsOf(s.settings.lists);
  return m.slots.filter((x): x is Exclude<MapSlot, { t: 'back' }> => x.t !== 'back').map(x => {
    const at = { sheet: x.sheet || m.sheet, ref: x.ref };
    if (x.t === 'count') { const n = engine().count(x.row, liveCol(x.col, own)); return { ...at, value: n || (x.zero ? 0 : null) }; }
    if (x.t === 'text') return { ...at, value: mapText(x.text, d) };
    if (x.t === 'list') { const n = rank(x); const row = who(x.state)[n]; return { ...at, value: row ? listValue(row, x.part, n) : null }; }
    const p = g[x.k] != null ? pm.get(g[x.k] as number) : undefined;
    return { ...at, value: p ? partOf(p, x.part) : null };
  });
}
// Οι γραμμές που έχει κάθε λίστα στον χάρτη: τα διαφορετικά i των κελιών της με όνομα (λίστα χωρίς καμία στήλη ονόματος: όλων των κελιών της)
export function listCells(slots: MapSlot[]): Map<string, Set<number>> {
  const named = new Map<string, Set<number>>(), any = new Map<string, Set<number>>();
  for (const x of slots) if (x.t === 'list') { any.set(x.state, (any.get(x.state) || new Set<number>()).add(x.i)); if (isNamePart(x.part)) named.set(x.state, (named.get(x.state) || new Set<number>()).add(x.i)); }
  return new Map([...any].map(([k, v]) => [k, named.get(k) || v]));
}
// Λίστες με περισσότερα άτομα τη μέρα αυτή από όσες γραμμές έχει ο χάρτης: [λίστα, άτομα, γραμμές]. Η εξαγωγή το λέει.
export function listsOver(s: AppState, d: ISODate, m: CellMap): { state: string; label: string; people: number; cells: number }[] {
  return [...listCells(m.slots)].map(([state, is]) => ({ state, label: listLabel(state), people: listRows(s, d, state).length, cells: is.size })).filter(x => x.people > x.cells);
}
// Θέσεις με άτομο τη μέρα αυτή που ο χάρτης δεν έχει κελί για το όνομά τους (keys: οι θέσεις της φάσης): η εξαγωγή το λέει, δεν το κρύβει
export function seatsWithoutCell(s: AppState, d: ISODate, m: CellMap, keys: string[]): string[] {
  const named = new Set<string>(m.skip || []); for (const x of m.slots) if (x.t === 'seat' && x.part !== 'rank') named.add(x.k);
  const pm = seatMap(s); const g = s.guards[d] || {};
  return keys.filter(k => g[k] != null && pm.has(g[k] as number) && !named.has(k));
}
