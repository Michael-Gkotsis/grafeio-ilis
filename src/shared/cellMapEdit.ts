// Η οθόνη «Χάρτης προτύπου» για τις Υπηρεσίες (βήμα 2, Michael 4/12): ο χρήστης λέει πάνω στην εικόνα του φύλλου τι μπαίνει σε κάθε κελί.
// Εδώ μόνο καθαρές συναρτήσεις: το σχήμα όσων ανταλλάσσουν οθόνη και main, οι πράξεις πάνω στο πρόχειρο του χάρτη (βάλε, βγάλε, έλεγχος)
// και οι ΠΡΟΤΑΣΕΙΣ: ό,τι βρίσκει η παλιά ανίχνευση λίστας (unitLists.ts detectSvc / matchSvc) γίνεται κελιά-προτάσεις που ο χρήστης δέχεται ή αλλάζει.
// Πρόταση δεν γράφεται ποτέ σε αρχείο: μπαίνει στον χάρτη μόνο όταν τη δεχτεί ο χρήστης.
import { backSlotLabel } from './cellMapBack';
import type { AppState, Phase, Post } from './domain';
import type { ISODate } from './dates';
import { postsOf } from './rules';
import { Grid, type SheetModel } from './sheetModel';
import { ST, STATE_TARGETS, stateRows, svcTargets, type SvcBlock, type SvcMatch, type SvcRow, type SvcSheet, type SvcTarget } from './unitLists';
import { MORE_LABEL, listLabel } from './cellMapLists';
import { LIST_PARTS, isNamePart, listCells, listRank, type CellMap, type ListPart, type MapHead, type MapSlot, type RowOp, type SeatPart } from './cellMap';

// ---- τι στέλνει το main στην οθόνη (η εικόνα του φύλλου, FormPv, πάει δίπλα: api.ts)
export interface MapModel {
  ok: true; file: string; name: string; hash: string; sheets: string[]; sheet: string; phase: Phase;
  texts: Record<string, string>;   // κελί «E10» → το κείμενο που έχει τώρα το αρχείο (μόνο όσα έχουν)
  fx: string[];                    // κελιά με τύπο: δεν γράφονται ποτέ
  props: MapSlot[];                // προτάσεις της εφαρμογής
  saved: CellMap | null;           // ο χάρτης που είναι ήδη αποθηκευμένος για αυτό το αρχείο και αυτή τη φάση
  ops?: RowOp[];                   // οι αλλαγές γραμμών που έχει ήδη η εικόνα και τα κείμενα (τα κελιά μετρούν μετά από αυτές)
  // μόνο για την ΗΚΑΙ (βήμα 3, cellMapHk.ts): το phase δεν παίζει ρόλο και τα props είναι άδεια (τα κελιά βγαίνουν από τις επικεφαλίδες)
  kind?: CellMap['kind'];          // χωρίς αυτό: 'services'
  heads?: MapHead[];               // επικεφαλίδες που η εφαρμογή αναγνωρίζει (προτάσεις)
  kids?: string[];                 // κελιά μέσα σε ένωση (όχι το πρώτο της): δεν γράφονται
  spans?: Record<string, [number, number]>;   // ΗΚΑΙ: το πρώτο κελί κάθε ένωσης → πόσες γραμμές και πόσες στήλες πιάνει («Πρόσθεσε στο έντυπο…», βήμα 4β)
  opNotes?: string[];              // κελιά με τύπο που διαβάζει μια γραμμή (στήλη) η οποία πήρε νέα δίπλα της, γραμμένο με τρόπο που η εφαρμογή δεν αλλάζει: ο χρήστης τα βλέπει
  moved?: MapMoved;                // «Το αρχείο άλλαξε» (βήμα 4α): το saved είναι τότε ο χάρτης του παλιού αρχείου, μεταφερμένος στο νέο (δεν είναι αποθηκευμένος)
  side?: boolean;                  // βήμα 5: άλλο φύλλο του αρχείου, όχι το φύλλο του χάρτη (χωρίς αλλαγές γραμμών, χωρίς saved): τα κελιά του μπαίνουν στον χάρτη με το όνομά του
}
// Τι βρήκε η σύγκριση του νέου αρχείου με το αντίγραφο που κρατά η εφαρμογή (cellMapMove.ts)
export interface MapMoved {
  same: number;                             // κελιά του χάρτη στην ίδια θέση
  moved: string[];                          // κελιά που βρέθηκαν σε άλλη θέση (η νέα θέση)
  lost: { ref: string; what: string }[];    // κελιά που δεν βρέθηκαν: η παλιά θέση και τι έγραφε εκεί η εφαρμογή
  heads: string[];                          // ΗΚΑΙ: κείμενα επικεφαλίδων που δεν βρέθηκαν
  opsLost: number;                          // αλλαγές γραμμών του χάρτη που δεν έγιναν στο νέο αρχείο
  rows: number[]; cols: string[];           // γραμμές και στήλες του νέου αρχείου με κείμενο που είναι νέες ή άλλαξαν
  was: string[];                            // τα κελιά του χάρτη στο παλιό έντυπο (για την εικόνα «Όπως ήταν»)
  gone?: string;                            // το φύλλο του χάρτη δεν υπάρχει στο νέο αρχείο (το όνομά του): τίποτα δεν μεταφέρθηκε
  seen?: boolean;                           // το νέο αρχείο έχει ήδη πρόχειρο του χρήστη: τις νέες θέσεις τις έχει δει
}
export interface MapTryReq { file?: string; sheet: string; phase: Phase; slots: MapSlot[]; skip: string[]; ops?: RowOp[]; heads?: MapHead[]; grow?: string[]; kind?: CellMap['kind']; date: ISODate; view?: string }   // view: το φύλλο που δείχνει η εικόνα της δοκιμής (χωρίς αυτό: το φύλλο του χάρτη)
export interface MapSaveReq { file?: string; sheet: string; phase: Phase; slots: MapSlot[]; skip: string[]; ops?: RowOp[]; heads?: MapHead[]; grow?: string[]; kind?: CellMap['kind']; done: boolean }   // kind: το βάζει το main από το έντυπο (χωρίς αυτό: 'services')
export interface MapTryRes { ok: true; written: number; refused: { ref: string; why: string }[]; warnings: string[] }

// ---- κελιά
export const refRC = (ref: string): { r: number; c: number } => { const m = /^([A-Z]+)(\d+)$/.exec(ref); if (!m) return { r: 0, c: 0 }; return { r: Number(m[2]), c: m[1].split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) }; };
export const rcRef = (r: number, c: number): string => { let s = ''; let n = c; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s + r; };
// από πάνω προς τα κάτω, μετά από αριστερά προς τα δεξιά: η σειρά με την οποία τα κελιά παίρνουν θέσεις
export const sortRefs = (refs: string[]): string[] => [...new Set(refs)].sort((a, b) => { const x = refRC(a), y = refRC(b); return x.r - y.r || x.c - y.c; });
// τα κελιά του ορθογωνίου ανάμεσα σε δύο κελιά (σύρσιμο): μόνο όσα υπάρχουν στην εικόνα (has)
export function boxRefs(a: string, b: string, has: (ref: string) => boolean): string[] {
  const x = refRC(a), y = refRC(b); const out: string[] = [];
  for (let r = Math.min(x.r, y.r); r <= Math.max(x.r, y.r); r++) for (let c = Math.min(x.c, y.c); c <= Math.max(x.c, y.c); c++) { const ref = rcRef(r, c); if (has(ref)) out.push(ref); }
  return out;
}

// ---- οι υπηρεσίες της εφαρμογής για τη φάση του εντύπου: κάθε μία με τις θέσεις της στη σειρά (και ο Λ/Υ, Δ/Υ)
export interface SvcOpt { value: string; label: string; seats: { k: string; label: string }[] }
export const phasePosts = (s: AppState, phase: Phase): Post[] => postsOf(s.settings.phase === phase ? s.settings : { ...s.settings, phase });
export function mapServices(s: AppState, phase: Phase): SvcOpt[] {
  return svcTargets(s, phasePosts(s, phase), phase).filter(t => !t.kept && t.posts.length).map(t => ({ value: t.value, label: t.label, seats: t.posts.map(p => ({ k: p.k, label: p.label })) }));
}

// ---- πράξεις πάνω στο πρόχειρο
const at = (x: { ref: string; sheet?: string }) => (x.sheet || '') + '!' + x.ref;
// τα νέα κελιά παίρνουν τη θέση όσων υπήρχαν στα ίδια κελιά
export function putSlots(slots: MapSlot[], add: MapSlot[]): MapSlot[] { const k = new Set(add.map(at)); return [...slots.filter(x => !k.has(at(x))), ...add]; }
export const dropSlots = (slots: MapSlot[], refs: string[]): MapSlot[] => { const k = new Set(refs); return slots.filter(x => x.sheet || !k.has(x.ref)); };
export const slotAt = (slots: MapSlot[], ref: string): MapSlot | undefined => slots.find(x => !x.sheet && x.ref === ref);
// οι θέσεις μιας υπηρεσίας που δεν έχουν ακόμα κελί για αυτό το κομμάτι (τα κελιά refs δεν μετράνε: ξαναπαίρνουν θέση)
export function freeSeats(svc: SvcOpt, slots: MapSlot[], part: SeatPart, refs: string[]): string[] {
  const own = new Set(refs); const used = new Set<string>(); for (const x of slots) if (x.t === 'seat' && x.part === part && !own.has(x.ref)) used.add(x.k);
  return svc.seats.map(x => x.k).filter(k => !used.has(k));
}
// κελί i → θέση i (όσα κελιά περισσεύουν μένουν χωρίς θέση)
export function seatSlots(refs: string[], seats: string[], part: SeatPart): MapSlot[] {
  return sortRefs(refs).map((ref, i): MapSlot | null => (seats[i] ? { ref, t: 'seat', k: seats[i], part } : null)).filter((x): x is MapSlot => !!x);
}
// λίστα ονομάτων: τα κελιά συνεχίζουν μετά τα κελιά που έχει ήδη η λίστα για αυτή τη στήλη (1ος, 2ος… από πάνω προς τα κάτω)· τα κελιά με το ίδιο i είναι η γραμμή ενός ατόμου
export function listSlots(slots: MapSlot[], refs: string[], state: string, part: ListPart): MapSlot[] {
  const own = new Set(refs); let i = 0; for (const x of slots) if (x.t === 'list' && x.state === state && x.part === part && (x.sheet || !own.has(x.ref))) i = Math.max(i, x.i + 1);
  return sortRefs(refs).map((ref, j): MapSlot => ({ ref, t: 'list', state, i: i + j, part }));
}

// ---- κελιά σε άλλο φύλλο του αρχείου (βήμα 5): στο πρόχειρο έχουν το όνομα του φύλλου τους, τα κελιά του φύλλου του χάρτη (main) δεν έχουν.
// Όταν η οθόνη δείχνει άλλο φύλλο (view), δουλεύει με τα κελιά ΟΠΩΣ ΤΑ ΒΛΕΠΕΙ αυτό: τα δικά του χωρίς όνομα φύλλου, όλα τα άλλα (και του φύλλου του χάρτη) με το όνομά τους.
// Έτσι κάθε πράξη του πρόχειρου (putSlots, dropSlots, listSlots…) ισχύει ίδια σε κάθε φύλλο· unviewSlots τα γυρίζει όπως αποθηκεύονται.
const bare = (x: MapSlot): MapSlot => { const { sheet: _s, ...rest } = x; return rest as MapSlot; };
export const viewSlots = (slots: MapSlot[], main: string, view: string): MapSlot[] => (view === main ? slots : slots.map(x => ((x.sheet || main) === view ? bare(x) : x.sheet ? x : { ...x, sheet: main })));
export const unviewSlots = (slots: MapSlot[], main: string, view: string): MapSlot[] => (view === main ? slots : slots.map(x => (!x.sheet ? { ...x, sheet: view } : x.sheet === main ? bare(x) : x)));
// πόσα κελιά έχει ο χάρτης σε κάθε άλλο φύλλο
export function sideCount(slots: MapSlot[]): Record<string, number> { const out: Record<string, number> = {}; for (const x of slots) if (x.sheet) out[x.sheet] = (out[x.sheet] || 0) + 1; return out; }
// ---- οι λίστες ονομάτων του πρόχειρου, για τη σύνοψη: πόσες γραμμές έχει η καθεμία και ποιες στήλες (σε όλα τα φύλλα)
export interface ListSum { state: string; label: string; rows: number; parts: ListPart[]; named: boolean }
export function listSums(slots: MapSlot[]): ListSum[] {
  const cells = listCells(slots);
  return [...cells].map(([state, is]) => { const parts = LIST_PARTS.filter(p => slots.some(x => x.t === 'list' && x.state === state && x.part === p)); return { state, label: listLabel(state), rows: is.size, parts, named: parts.some(isNamePart) }; });
}
// λίστα που βγήκε από τον χάρτη δεν μένει στις «νέες γραμμές»
export const liveGrow = (grow: string[] | undefined, slots: MapSlot[]): string[] => { const have = listCells(slots); return (grow || []).filter(k => have.has(k)); };

// ---- αλλαγές γραμμών του εντύπου (βήμα 2γ, cellMap.ts RowOp): τα κελιά του πρόχειρου ακολουθούν τις γραμμές τους
// Μια αλλαγή όπως τη βλέπουν τα κελιά του πρόχειρου. delc = στήλες που φεύγουν: είναι μόνο η «πίσω» μιας νέας στήλης (backOp), δεν αποθηκεύεται και δεν εκτελείται σε αρχείο.
export type Shift = RowOp | { t: 'delc'; c: number; n: number };
// η γραμμή r (από 1) μετά την αλλαγή· null = σβήστηκε
export const rowAfter = (op: Shift, r: number): number | null =>
  op.t === 'del' ? (r < op.r ? r : r < op.r + op.n ? null : r - op.n) : op.t === 'copy' ? (r > op.to ? r + op.n : r) : op.t === 'row' ? (r > op.r + op.n - 1 ? r + op.n : r) : r;
// η στήλη c (από 1) μετά την αλλαγή· null = έφυγε
export const colAfter = (op: Shift, c: number): number | null =>
  op.t === 'col' ? (c > op.c + op.n - 1 ? c + op.n : c) : op.t === 'delc' ? (c < op.c ? c : c < op.c + op.n ? null : c - op.n) : c;
// ένα κελί μετά την αλλαγή· null = η γραμμή ή η στήλη του έφυγε
export function refAfter(op: Shift, ref: string): string | null {
  const a = refRC(ref); const r = rowAfter(op, a.r), c = colAfter(op, a.c);
  return r == null || c == null ? null : r === a.r && c === a.c ? ref : rcRef(r, c);
}
// τα κελιά μετά την αλλαγή: όσα ήταν σε γραμμή που έφυγε βγαίνουν, τα από κάτω ακολουθούν (κελιά άλλου φύλλου δεν αλλάζουν). Οι νέες γραμμές ενός αντιγράφου δεν έχουν κελιά: τα λέει ο χρήστης.
export function shiftSlots(slots: MapSlot[], op: Shift): MapSlot[] {
  const out: MapSlot[] = [];
  for (const x of slots) { if (x.sheet) { out.push(x); continue; } const ref = refAfter(op, x.ref); if (ref != null) out.push(ref === x.ref ? x : { ...x, ref }); }
  return out;
}
// τα κελιά που χάνονται με την αλλαγή (για να γυρίσουν με την «Αναίρεση»)
export const goneSlots = (slots: MapSlot[], op: Shift): MapSlot[] => slots.filter(x => !x.sheet && refAfter(op, x.ref) == null);
// η αλλαγή που φέρνει τα κελιά πίσω στις γραμμές που είχαν πριν από την op (μόνο για το shiftSlots: δεν εκτελείται σε αρχείο)
export const backOp = (op: RowOp): Shift =>
  op.t === 'copy' ? { t: 'del', r: op.to + 1, n: op.n } : op.t === 'row' ? { t: 'del', r: op.r + op.n, n: op.n } : op.t === 'col' ? { t: 'delc', c: op.c + op.n, n: op.n } : { t: 'copy', r: op.r, n: op.n, to: op.r - 1 };
// οι γραμμές του εντύπου (όπως είναι μετά από όλες τις αλλαγές) που είναι αντίγραφα: τα κείμενά τους είναι αντιγραμμένα, άρα η ανίχνευση δεν προτείνει τίποτα εκεί
export function copiedRows(ops: RowOp[]): Set<number> {
  let rows: number[] = [];
  for (const op of ops) { rows = rows.map(r => rowAfter(op, r)).filter((r): r is number => r != null); if (op.t === 'copy') for (let i = 1; i <= op.n; i++) rows.push(op.to + i); }
  return new Set(rows);
}
// οι γραμμές που πιάνουν τα επιλεγμένα κελιά, από την πρώτη ως την τελευταία
export function selRows(refs: string[]): { r: number; n: number } | null {
  const rs = refs.map(a => refRC(a).r).filter(r => r > 0); if (!rs.length) return null;
  const r = Math.min(...rs); return { r, n: Math.max(...rs) - r + 1 };
}
export const rowsText = (x: { r: number; n: number }, one = 'τη γραμμή ', many = 'τις γραμμές '): string => (x.n === 1 ? one + x.r : many + x.r + '–' + (x.r + x.n - 1));
// πόσες γραμμές έφυγαν και πόσες μπήκαν συνολικά
export const opsCount = (ops: RowOp[]): { del: number; add: number } => ({ del: ops.reduce((a, o) => a + (o.t === 'del' ? o.n : 0), 0), add: ops.reduce((a, o) => a + (o.t === 'copy' || o.t === 'row' ? o.n : 0), 0) });
// πόσες στήλες μπήκαν (ΗΚΑΙ, «Πρόσθεσε στο έντυπο…»)
export const opsCols = (ops: RowOp[]): number => ops.reduce((a, o) => a + (o.t === 'col' ? o.n : 0), 0);

// ---- έλεγχος πριν την αποθήκευση: υπηρεσίες της εφαρμογής με θέσεις που δεν έχουν κελί ονόματος και ο χρήστης δεν είπε «δεν μπαίνει»
export interface MapCheck { noCell: { value: string; label: string; seats: { k: string; label: string }[] }[]; seats: number; lists: number; texts: number }
export function mapCheck(svcs: SvcOpt[], slots: MapSlot[], skip: string[]): MapCheck {
  const named = new Set<string>(skip); let seats = 0, lists = 0, texts = 0;
  for (const x of slots) { if (x.t === 'seat') { seats++; if (x.part !== 'rank') named.add(x.k); } else if (x.t === 'list') lists++; else if (x.t === 'text') texts++; }
  const noCell = svcs.map(v => ({ value: v.value, label: v.label, seats: v.seats.filter(x => !named.has(x.k)) })).filter(v => v.seats.length);
  return { noCell, seats, lists, texts };
}
// θέση που πήρε κελί ονόματος δεν μένει στο «Δεν μπαίνουν σε αυτό το έντυπο» (αλλιώς η οθόνη λέει ότι δεν μπαίνει ενώ γράφεται)
export function liveSkip(skip: string[], slots: MapSlot[]): string[] {
  const named = new Set<string>(); for (const x of slots) if (x.t === 'seat' && x.part !== 'rank') named.add(x.k);
  return skip.filter(k => !named.has(k));
}
// τι λέει ένα κελί του χάρτη, για την οθόνη
export const PART_LABEL: Record<ListPart, string> = { who: 'Βαθμός και ονοματεπώνυμο', name: 'Ονοματεπώνυμο', last: 'Επώνυμο', first: 'Όνομα', rank: 'Βαθμός', ...MORE_LABEL };
// slots: τα κελιά του χάρτη, για να φανεί ποιο άτομο της λίστας παίρνει το κελί (listRank: χωρίς κενά)
export function slotLabel(x: MapSlot, svcs: SvcOpt[], slots?: MapSlot[]): string {
  if (x.t === 'seat') { for (const v of svcs) { const p = v.seats.find(y => y.k === x.k); if (p) return p.label + ' · ' + PART_LABEL[x.part]; } return 'Θέση που δεν υπάρχει πια (' + x.k + ')'; }
  if (x.t === 'list') return listLabel(x.state) + ' · ' + ((slots ? listRank(slots)(x) : x.i) + 1) + 'ος · ' + PART_LABEL[x.part];
  if (x.t === 'text') return x.text ? 'Κείμενο: ' + x.text : 'Άδειο κελί';
  if (x.t === 'back') return backSlotLabel(x, slots);
  return 'Αριθμός';
}
// θέσεις του χάρτη που δεν υπάρχουν πια στην εφαρμογή (η υπηρεσία σβήστηκε ή άλλαξε): ο χάρτης θέλει ξανά απάντηση για αυτά τα κελιά
export const deadSeats = (svcs: SvcOpt[], slots: MapSlot[]): MapSlot[] => { const ks = new Set(svcs.flatMap(v => v.seats.map(x => x.k))); return slots.filter(x => x.t === 'seat' && !ks.has(x.k)); };

// ---- κείμενο με τη μέρα: πρόταση από το κείμενο που έχει το κελί («… ΤΗΣ 01/01/2026» → «… ΤΗΣ {date}»)· null = το κείμενο δεν έχει ημερομηνία
const DAYS = /(ΔΕΥΤΕΡΑ|ΤΡΙΤΗ|ΤΕΤΑΡΤΗ|ΠΕΜΠΤΗ|ΠΑΡΑΣΚΕΥΗ|ΣΑΒΒΑΤΟ|ΚΥΡΙΑΚΗ)/;
export function textWithDay(raw: string): string | null {
  const t = raw.replace(/\s+/g, ' ').trim(); if (!t) return null;
  let out = t.replace(/\d{1,2}\s*[/.\-]\s*\d{1,2}\s*[/.\-]\s*\d{2,4}/, '{date}');
  if (out === t) out = t.replace(/\d{1,2}\s+[Α-ΩA-Z]{3,}\.?\s+\d{4}/, '{dateLong}');
  if (out === t) out = t.replace(/((?:^|\s)(?:ΤΗΣ|ΤΗΝ|ΣΤΙΣ|ΓΙΑ|ΗΜΕΡΑΣ|ΗΜΕΡΟΜΗΝΙΑ:?))\s*(?:\d{1,2}|[_….]{2,})?$/, '$1 {dateLong}');
  const withDay = out.replace(DAYS, '{weekday}');
  return withDay === t ? null : withDay;
}

// ---- προτάσεις από την ανίχνευση λίστας: κάθε μπλοκ που ταίριαξε με υπηρεσία δίνει τα κελιά βαθμού και ονόματος των θέσεών της,
// κάθε μπλοκ-κατάσταση τα κελιά της λίστας της, και ο τίτλος «ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ …» το κείμενο με τη μέρα. Ίδια σειρά θέσεων με το planSvc.
export function proposeSvc(sh: SheetModel, det: SvcSheet, matches: SvcMatch[], targets: SvcTarget[]): MapSlot[] {
  const g = new Grid(sh); const rc = det.cols.rank.c, nc = det.cols.name.c; if (nc == null) return [];
  const out = new Map<string, MapSlot>(); const done = new Set<number>();
  const cell = (r: number, c: number): string | null => { const m = g.mergeOf(r, c); const a = m ? { r: m.r1, c: m.c1 } : { r, c }; return g.isFormula(a.r, a.c) ? null : rcRef(a.r + 1, a.c + 1); };
  const put = (r: number, make: (part: SeatPart) => Omit<MapSlot, 'ref'>) => {
    if (done.has(r)) return; done.add(r);
    const n = cell(r, nc); if (n && !out.has(n)) out.set(n, { ref: n, ...make('name') } as MapSlot);
    const k = rc != null ? cell(r, rc) : null; if (k && !out.has(k)) out.set(k, { ref: k, ...make('rank') } as MapSlot);
  };
  const units: { t: SvcTarget; blocks: SvcBlock[] }[] = [];
  for (const m of matches) {
    if (!m.value || m.value === 'ignore' || (m.sure !== 'sure' && m.sure !== 'suggest' && m.sure !== 'mine')) continue;
    const t = targets.find(x => x.value === m.value); if (!t || t.kept) continue;
    const same = Math.max(1, ...t.groups.map(gp => gp.length)) > 1 ? units.find(u => u.t.value === m.value) : undefined;
    if (same) same.blocks.push(m.block); else units.push({ t, blocks: [m.block] });
  }
  // κάθε θέση προτείνεται μία φορά: δεύτερο μπλοκ με την ίδια λέξη (π.χ. «ΘΑΛΑΜΟΦΥΛΑΚΕΣ» δύο φορές) συνεχίζει με όσες θέσεις έμειναν
  const used = new Set<string>(); const seat = (post: Post, row: SvcRow) => { if (done.has(row.r)) return; used.add(post.k); put(row.r, part => ({ t: 'seat', k: post.k, part })); };
  for (const { t, blocks } of units) {
    const left: Post[] = []; const groups = t.groups.map(gp => gp.filter(p => !used.has(p.k))).filter(gp => gp.length);
    groups.forEach((gp, gi) => { const rows: SvcRow[] = blocks.flatMap(b => (b.groups[gi] || []).map(i => b.rows[i])); gp.forEach((post, pi) => { const row = rows[pi]; if (row) seat(post, row); else left.push(post); }); });
    const spare = blocks.flatMap(b => b.groups.slice(groups.length).flatMap(grp => grp.map(i => b.rows[i])));
    for (const post of left) { const row = spare.shift(); if (row) seat(post, row); }
  }
  for (const m of matches) {
    if (!m.value.startsWith(ST) || !STATE_TARGETS.some(x => x.value === m.value) || m.sure === 'ignored' || m.sure === 'unknown') continue;
    let i = 0; for (const r of stateRows(g, m.block, det.cols.label.c, det.end)) { if (done.has(r)) continue; const n = i++; put(r, part => ({ t: 'list', state: m.value, i: n, part })); }
  }
  if (det.title != null) for (let c = 0; c < (sh.rows[det.title]?.length ?? 0); c++) {
    const raw = sh.rows[det.title][c]; if (typeof raw !== 'string' || g.isFormula(det.title, c)) continue;
    const text = textWithDay(raw); const ref = rcRef(det.title + 1, c + 1); if (text && !out.has(ref)) { out.set(ref, { ref, t: 'text', text }); break; }
  }
  return [...out.values()];
}
