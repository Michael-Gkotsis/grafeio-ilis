// Η ΗΚΑΙ στον «Χάρτη προτύπου» (βήμα 3, Michael 4/12). Ο χρήστης δεν απαντά κελί κελί: λέει τι σημαίνει μια ΕΠΙΚΕΦΑΛΙΔΑ του εντύπου
// (cellMap.ts MapHead: who = ποιους μετρά, col = ποια κατάσταση, skip = δεν μετριέται) και η εφαρμογή βρίσκει τα κελιά όπου μια επικεφαλίδα
// «ποιους» διασταυρώνεται με μια επικεφαλίδα «τι». Η φορά δεν παίζει ρόλο: η μία είναι αριστερά στη γραμμή του κελιού, η άλλη πάνω στη στήλη του.
// Μόνο καθαρές συναρτήσεις. Τίποτα εδώ δεν γράφει σε αρχείο: τα κελιά γίνονται slots του χάρτη και τα γράφει το main/cellFill.ts.
//   crossCells   = τα κελιά-πλήθη που βγαίνουν από τις επικεφαλίδες
//   proposeHeads = οι επικεφαλίδες που η εφαρμογή αναγνωρίζει με βεβαιότητα από τις λέξεις τους (προτάσεις: τις δέχεται ο χρήστης)
//   askHeads     = ετικέτες δίπλα σε απαντημένες επικεφαλίδες που θέλουν απάντηση (αλλιώς τα κελιά τους μένουν άδεια χωρίς να το ξέρει κανείς)
//   hkCover      = γραμμές και καταστάσεις της ΗΚΑΙ που δεν έχουν κανένα κελί στον χάρτη (πριν την «Αποθήκευση και χρήση»)
//   hkUnshown    = άτομα της μέρας που κανένα κελί του χάρτη δεν μετρά (η εξαγωγή το λέει πάντα, και όταν ο χρήστης είπε «δεν μπαίνει»)
import { BACK_SHORT, BACK_SKIP, isBackItem } from './cellMapBack';
import { hkOn, type AppState, type Settings } from './domain';
import type { ISODate } from './dates';
import { DERIVED_COLS, HkEngine, defaultColRule, liveCol, resolveRow, type ColRule, type RowRule } from './hkRules';
import { buildLexicon } from './lexicon';
import { absKeysOf, hkColLabel, hkColsOf, hkRowList, kolKeysOf } from './ranks';
import { hkaiClassify } from './rules';
import { hkRowLabel } from './unit';
import { rcRef, refAfter, refRC, shiftSlots, type Shift } from './cellMapEdit';
import type { CellMap, MapHead, MapSlot } from './cellMap';

// το φύλλο όπως το ξέρει η οθόνη: κείμενα κελιών, κελιά με τύπο, κελιά μέσα σε ένωση (όχι το πρώτο της)
export interface HkSheet { texts: Record<string, string>; fx: string[]; kids?: string[] }
const LETTER = /\p{L}/u;
// ετικέτα = κελί με κείμενο που έχει γράμμα (ένας αριθμός από την προηγούμενη χρήση του εντύπου δεν είναι ετικέτα)
export const isLabel = (t: string | undefined): boolean => !!t && LETTER.test(t);

interface H { ref: string; r: number; c: number; t: 'who' | 'col' }
interface G { label: Set<string>; fx: Set<string>; kids: Set<string>; byRow: Map<number, number[]>; byCol: Map<number, number[]> }
// εμπόδια = κάθε ετικέτα και κάθε επικεφαλίδα: ανάμεσα σε μια επικεφαλίδα και στο κελί της δεν μπαίνει άλλη
function gridOf(sh: HkSheet, heads: { ref: string }[]): G {
  const label = new Set<string>(); for (const [ref, t] of Object.entries(sh.texts)) if (isLabel(t)) label.add(ref);
  const byRow = new Map<number, number[]>(), byCol = new Map<number, number[]>();
  for (const ref of new Set([...label, ...heads.map(h => h.ref)])) {
    const { r, c } = refRC(ref); if (!r) continue;
    const a = byRow.get(r); if (a) a.push(c); else byRow.set(r, [c]);
    const b = byCol.get(c); if (b) b.push(r); else byCol.set(c, [r]);
  }
  return { label, fx: new Set(sh.fx), kids: new Set(sh.kids || []), byRow, byCol };
}
const between = (l: number[] | undefined, lo: number, hi: number): boolean => !!l && l.some(x => x > lo && x < hi);
// το κελί όπου η a (αριστερά, στη γραμμή του) διασταυρώνεται με τη b (πάνω, στη στήλη του)· null = δεν υπάρχει ή δεν γράφεται
function meet(a: H, b: H, g: G): string | null {
  if (a.t === b.t || b.c <= a.c || a.r <= b.r) return null;
  const ref = rcRef(a.r, b.c);
  if (g.label.has(ref) || g.fx.has(ref) || g.kids.has(ref)) return null;
  return between(g.byRow.get(a.r), a.c, b.c) || between(g.byCol.get(b.c), b.r, a.r) ? null : ref;
}
const live = (heads: MapHead[]): H[] => heads.filter(h => h.t !== 'skip').map(h => ({ ref: h.ref, ...refRC(h.ref), t: h.t as 'who' | 'col' })).filter(h => h.r > 0);

// who / of = οι δύο επικεφαλίδες από τις οποίες βγήκε το κελί (η οθόνη δείχνει από πού ήρθε)
export interface CrossCell { ref: string; row: RowRule; col: ColRule; who: string; of: string }
export function crossCells(heads: MapHead[], sh: HkSheet): CrossCell[] {
  const hs = live(heads); const g = gridOf(sh, heads); const by = new Map(heads.map(h => [h.ref, h])); const out: CrossCell[] = [];
  for (const a of hs) for (const b of hs) {
    const ref = meet(a, b, g); if (!ref) continue;
    const w = by.get(a.t === 'who' ? a.ref : b.ref), k = by.get(a.t === 'col' ? a.ref : b.ref);
    if (w?.t === 'who' && k?.t === 'col') out.push({ ref, row: w.row, col: k.col, who: w.ref, of: k.ref });
  }
  return out.sort((x, y) => { const p = refRC(x.ref), q = refRC(y.ref); return p.r - q.r || p.c - q.c; });
}
export const crossSlots = (cells: CrossCell[]): MapSlot[] => cells.map(x => ({ ref: x.ref, t: 'count', row: x.row, col: x.col }));

// Οι επικεφαλίδες που η εφαρμογή αναγνωρίζει με βεβαιότητα: γραμμή της ΗΚΑΙ (και βαθμός, «Λχίες (ΕΠΟΠ)») ή κατάσταση. Σύνολα και «Διαθέσιμοι» δεν
// προτείνονται ποτέ (στα έντυπα είναι συνήθως τύποι· τα λέει ο χρήστης). Λέξη που διαβάζεται και ως γραμμή και ως κατάσταση δεν προτείνεται.
// Μένουν μόνο όσες δίνουν έστω ένα κελί: ένας τίτλος που μοιάζει με κατάσταση δεν γίνεται πρόταση.
const HEAD_MAX = 60;
export type HeadGuess = { t: 'who'; row: RowRule } | { t: 'col'; col: ColRule };
// τι διαβάζει η εφαρμογή σε μια ετικέτα (null = τίποτα βέβαιο)· η οθόνη το βάζει έτοιμο στην απάντηση όταν ο χρήστης πατήσει την ετικέτα
export function headGuesser(st: Settings): (text: string) => HeadGuess | null {
  const lex = buildLexicon({ lists: st.lists }); const rows = hkRowList(st.lists); const own = hkColsOf(st.lists);
  return text => {
    if (!isLabel(text) || text.length > HEAD_MAX) return null;
    const row = resolveRow(text, lex.match(text, { kinds: ['hkrow', 'total'] }), { lex, rows, settings: st }).rule;
    const m = lex.match(text, { kinds: ['hkcol'] }); const k = m.confidence === 'sure' && m.concept?.startsWith('hkcol:') ? m.concept.slice(6) : '';
    const col = k && !(DERIVED_COLS as readonly string[]).includes(k) ? defaultColRule(k, own) : null;
    return row && !col ? { t: 'who', row } : col && !row ? { t: 'col', col } : null;
  };
}
export function proposeHeads(sh: HkSheet, st: Settings): MapHead[] {
  const guess = headGuesser(st); const cand: MapHead[] = [];
  for (const [ref, text] of Object.entries(sh.texts)) { const x = guess(text); if (x) cand.push({ ref, ...x }); }
  const used = new Set<string>(); for (const x of crossCells(cand, sh)) { used.add(x.who); used.add(x.of); }
  return cand.filter(h => used.has(h.ref));
}

// Ετικέτες που θέλουν απάντηση: είναι στην ίδια γραμμή ή στήλη με απαντημένη επικεφαλίδα και, αν είχαν το ίδιο είδος, θα έδιναν κελιά (cells).
// Π.χ. η στήλη «ΚΑΡΑΝΤΙΝΑ» ανάμεσα σε στήλες καταστάσεων: ο χρήστης λέει τι μετρά, ή «δεν μετριέται».
export interface HeadAsk { ref: string; t: 'who' | 'col'; cells: string[] }
export function askHeads(heads: MapHead[], sh: HkSheet): HeadAsk[] {
  const hs = live(heads); const g = gridOf(sh, heads); const done = new Set(heads.map(h => h.ref)); const out: HeadAsk[] = [];
  for (const ref of g.label) {
    if (done.has(ref)) continue; const { r, c } = refRC(ref); if (!r) continue;
    for (const t of ['who', 'col'] as const) {
      if (!hs.some(h => h.t === t && (h.r === r || h.c === c))) continue;
      const x: H = { ref, r, c, t }; const cells: string[] = [];
      for (const h of hs) { const p = meet(x, h, g) || meet(h, x, g); if (p) cells.push(p); }
      if (cells.length) { out.push({ ref, t, cells }); break; }
    }
  }
  return out.sort((x, y) => { const p = refRC(x.ref), q = refRC(y.ref); return p.r - q.r || p.c - q.c; });
}

// ---- τι δεν έχει κελί
const shows = (col: ColRule, key: string): boolean => (col.t === 'state' ? col.keys.includes(key) : col.t === 'sum' ? col.of.some(c => shows(c, key)) : false);
export const ROW_SKIP = 'row:', COL_SKIP = 'col:';   // κλειδιά του CellMap.skip για την ΗΚΑΙ
export interface HkCover { rows: { key: string; label: string }[]; cols: { key: string; label: string }[] }
// Γραμμές και καταστάσεις της ΗΚΑΙ της μονάδας που κανένα κελί-πλήθος δεν μετρά και ο χρήστης δεν είπε «δεν μπαίνει σε αυτό το έντυπο».
// Κατάσταση μέσα σε σύνολο («Σύνολο απόντων») μετριέται.
export function hkCover(st: Settings, slots: MapSlot[], skip: string[]): HkCover {
  const no = new Set(skip); const counts = slots.filter((x): x is MapSlot & { t: 'count' } => x.t === 'count');
  const own = hkColsOf(st.lists); const cols = counts.map(x => liveCol(x.col, own));
  const rows = hkRowList(st.lists).filter(k => !no.has(ROW_SKIP + k) && !counts.some(x => x.row.keys.includes(k)));
  const keys = [...kolKeysOf(st.lists), ...absKeysOf(st.lists)].filter(k => k !== 'bl' && !no.has(COL_SKIP + k) && !cols.some(c => shows(c, k)));
  return { rows: rows.map(key => ({ key, label: hkRowLabel(key, st) })), cols: keys.map(key => ({ key, label: hkColLabel(key, st.lists) })) };
}

// Τα άτομα της μέρας που ο χάρτης δεν μετρά: rows = άτομα γραμμής που κανένα κελί δεν μετρά· states = άτομα σε κατάσταση που κανένα κελί
// της γραμμής τους δεν δείχνει (ο αριθμός τους μένει μόνο στη δύναμη). Μετρούν και οι αριθμοί χωρίς ονόματα (στελέχη των Ρυθμίσεων, κελιά με το χέρι).
export interface HkUnshown { rows: { key: string; label: string; n: number }[]; states: { key: string; label: string; n: number }[] }
export function hkUnshown(s: AppState, d: ISODate, m: CellMap): HkUnshown {
  const st = s.settings; const own = hkColsOf(st.lists);
  const counts = m.slots.filter((x): x is MapSlot & { t: 'count' } => x.t === 'count').map(x => ({ row: x.row, col: liveCol(x.col, own) }));
  const eng = new HkEngine(hkaiClassify(s, d), buildLexicon({ lists: st.lists }), hkOn(st, 'prov') ? st.hkai?.prov || {} : {});
  const rows = new Map<string, number>(), states = new Map<string, number>(); const add = (mp: Map<string, number>, k: string, n: number) => { mp.set(k, (mp.get(k) || 0) + n); };
  for (const w of eng.cls.who) {
    const mine = counts.filter(x => eng.matches(x.row, w));
    if (!mine.length) add(rows, w.row, 1); else if (w.col != null && !mine.some(x => shows(x.col, w.col as string))) add(states, w.col, 1);
  }
  const plain = counts.filter(x => !x.row.origins && !x.row.ranks && !x.row.who);
  for (const [r, n] of Object.entries(eng.cls.fixed)) if (n > 0 && !plain.some(x => x.row.keys.includes(r))) add(rows, r, n);
  for (const [r, by] of Object.entries(eng.cls.manual)) for (const [k, n] of Object.entries(by)) if (n > 0 && k !== 'bl' && plain.some(x => x.row.keys.includes(r)) && !plain.some(x => x.row.keys.includes(r) && shows(x.col, k))) add(states, k, n);
  return { rows: [...rows].map(([key, n]) => ({ key, label: hkRowLabel(key, st), n })), states: [...states].map(([key, n]) => ({ key, label: hkColLabel(key, st.lists), n })) };
}

// ---- το πρόχειρο της οθόνης «Χάρτης…» της ΗΚΑΙ (βήμα 3β, renderer/screens/cellMapHk.ts)
// heads = οι απαντημένες επικεφαλίδες· own = κελιά που ο χρήστης είπε ένα ένα (πλήθος σε φόρμα «ετικέτα: αριθμός», κείμενο με τη μέρα)·
// off = κελιά διασταύρωσης που έβγαλε («Τίποτα»)· skip = γραμμές / καταστάσεις «δεν μπαίνει σε αυτό το έντυπο»· zero = τα πλήθη γράφουν 0 αντί για κενό
export interface HkDraft { heads: MapHead[]; own: MapSlot[]; off: string[]; skip: string[]; zero: boolean }
export const HK_DRAFT0: HkDraft = { heads: [], own: [], off: [], skip: [], zero: false };
const plainSlot = (x: MapSlot, zero: boolean): MapSlot => (x.t === 'count' ? { ref: x.ref, t: 'count', row: x.row, col: x.col, ...(zero ? { zero: true } : {}) } : x);
// τα κελιά του χάρτη που δίνει το πρόχειρο: οι διασταυρώσεις των επικεφαλίδων (όχι όσες έβγαλε), και από πάνω όσα είπε ένα ένα
export function hkSlots(d: HkDraft, sh: HkSheet): MapSlot[] {
  const mine = new Set(d.own.map(x => x.ref)), off = new Set(d.off);
  return [...crossSlots(crossCells(d.heads, sh)).filter(x => !mine.has(x.ref) && !off.has(x.ref)), ...d.own].map(x => plainSlot(x, d.zero));
}
const sameRule = (a: MapSlot, b: MapSlot): boolean => a.t === 'count' && b.t === 'count' && JSON.stringify([a.row, a.col]) === JSON.stringify([b.row, b.col]);
// το πρόχειρο από έναν αποθηκευμένο χάρτη: κελί που δεν βγαίνει από τις επικεφαλίδες του (ή έχει άλλο κανόνα) είναι «ένα ένα»· διασταύρωση που λείπει είναι «βγαλμένη»
export function hkDraftOf(saved: CellMap | null, sh: HkSheet): HkDraft {
  if (!saved) return HK_DRAFT0;
  const heads = saved.heads || []; const cross = new Map(crossSlots(crossCells(heads, sh)).map(x => [x.ref, x]));
  const slots = saved.slots.filter(x => !x.sheet); const have = new Set(slots.map(x => x.ref)); const counts = slots.filter(x => x.t === 'count');
  return {
    heads, own: slots.filter(x => { const c = cross.get(x.ref); return !c || !sameRule(c, x); }).map(x => plainSlot(x, false)),
    off: [...cross.keys()].filter(ref => !have.has(ref)), skip: saved.skip || [], zero: counts.length > 0 && counts.every(x => x.t === 'count' && x.zero === true)
  };
}
// «Πρόσθεσε στο έντυπο…» (βήμα 4β): μετά από μια νέα γραμμή ή στήλη (ή την αναίρεσή της) οι επικεφαλίδες, τα κελιά «ένα ένα» και τα βγαλμένα κελιά ακολουθούν
// τις γραμμές και τις στήλες τους· ό,τι ήταν σε γραμμή ή στήλη που έφυγε βγαίνει από το πρόχειρο
export const shiftHeads = (heads: MapHead[], op: Shift): MapHead[] => heads.map(h => { const ref = refAfter(op, h.ref); return ref == null ? null : ref === h.ref ? h : { ...h, ref }; }).filter((h): h is MapHead => !!h);
export function hkShift(d: HkDraft, op: Shift): HkDraft {
  return { ...d, heads: shiftHeads(d.heads, op), own: shiftSlots(d.own, op), off: d.off.map(ref => refAfter(op, ref)).filter((x): x is string => !!x) };
}
// τα κίτρινα κελιά: όσα θα έμπαιναν αν ο χρήστης δεχόταν τις προτάσεις επικεφαλίδων (props) που δεν έχει απαντήσει ακόμα
export function hkPropCells(d: HkDraft, props: MapHead[], sh: HkSheet): CrossCell[] {
  const done = new Set(d.heads.map(h => h.ref)); const left = props.filter(h => !done.has(h.ref)); if (!left.length) return [];
  const have = new Set([...hkSlots(d, sh).map(x => x.ref), ...d.off]);
  return crossCells([...d.heads, ...left], sh).filter(x => !have.has(x.ref));
}
// τα κλειδιά «δεν μπαίνει σε αυτό το έντυπο» για ό,τι λείπει
export const coverKeys = (c: HkCover): string[] => [...c.rows.map(x => ROW_SKIP + x.key), ...c.cols.map(x => COL_SKIP + x.key)];
// γραμμή ή κατάσταση που πήρε κελί δεν μένει στο «δεν μπαίνει»: αν το κελί φύγει αργότερα, η οθόνη ρωτά ξανά
export function hkPrune(d: HkDraft, sh: HkSheet, st: Settings): HkDraft {
  if (!d.skip.length) return d; const open = new Set(coverKeys(hkCover(st, hkSlots(d, sh), []))); const skip = d.skip.filter(k => open.has(k) || k.startsWith(BACK_SKIP));   // τα «δεν μπαίνει» της πίσω σελίδας (βήμα 5γ) τα κρατά η οθόνη
  return skip.length === d.skip.length ? d : { ...d, skip };
}
// τι θα έλειπε αν ο χρήστης δεχόταν και τις προτάσεις που περιμένουν (η οθόνη δεν δείχνει ως «χωρίς κελί» ό,τι έχει κίτρινο κελί)
export function hkCoverShown(d: HkDraft, props: MapHead[], sh: HkSheet, st: Settings): HkCover {
  return hkCover(st, [...hkSlots(d, sh), ...crossSlots(hkPropCells(d, props, sh))], d.skip);
}
// τα ονόματα όσων είπε «δεν μπαίνει σε αυτό το έντυπο»
export function skipLabels(skip: string[], st: Settings): string[] {
  return skip.map(k => { const b = k.startsWith(BACK_SKIP) ? k.slice(BACK_SKIP.length) : ''; return isBackItem(b) ? BACK_SHORT[b] + ' (πίσω σελίδα)' : k.startsWith(ROW_SKIP) ? hkRowLabel(k.slice(ROW_SKIP.length), st) : k.startsWith(COL_SKIP) ? hkColLabel(k.slice(COL_SKIP.length), st.lists) : k; });
}
// γιατί δεν ανοίγει ακόμα η «Αποθήκευση και χρήση» ('' = ανοίγει)· refused: κελιά που η δοκιμή δεν έγραψε
export function hkWhyNot(d: HkDraft, sh: HkSheet, st: Settings, refused: { ref: string }[] = []): string {
  const slots = hkSlots(d, sh); if (!slots.length) return 'Ο χάρτης δεν έχει κανένα κελί';
  const ask = askHeads(d.heads, sh); if (ask.length) return 'Επικεφαλίδες που θέλουν απάντηση: ' + ask.slice(0, 4).map(a => '«' + (sh.texts[a.ref] || a.ref) + '»').join(', ') + (ask.length > 4 ? '…' : '');
  const c = hkCover(st, slots, d.skip); const left = [...c.rows, ...c.cols]; if (left.length) return 'Χωρίς κελί: ' + left.slice(0, 4).map(x => x.label).join(', ') + (left.length > 4 ? '…' : '');
  if (refused.length) return 'Κελιά που δεν γράφονται: ' + refused.map(x => x.ref).join(', ');
  return '';
}

// κελί έξω από πίνακα («ΣΕ ΥΠΗΡΕΣΙΑ: 3»): η πιο κοντινή ετικέτα αριστερά του στην ίδια γραμμή (ως 6 στήλες) και ό,τι διαβάζει εκεί η εφαρμογή με βεβαιότητα.
// Η οθόνη το βάζει ως πρώτη απάντηση στο πλαίσιο του κελιού· ο χρήστης το βλέπει και πατά «Βάλε» ή το αλλάζει.
export function leftGuess(ref: string, sh: HkSheet, st: Settings): { ref: string; text: string; row: RowRule; col: ColRule | null } | null {
  const { r, c } = refRC(ref); if (!r) return null;
  for (let k = c - 1; k >= 1 && k >= c - 6; k--) {
    const at = rcRef(r, k); const text = sh.texts[at]; if (!isLabel(text)) continue;
    const g = headGuesser(st)(text); if (!g) return null;
    return g.t === 'col' ? { ref: at, text, row: { keys: hkRowList(st.lists) }, col: g.col } : { ref: at, text, row: g.row, col: null };
  }
  return null;
}

// ---- τι λέει ένας κανόνας, για την οθόνη, και οι επιλογές «τι μετρά»
export type ColPick = 'states' | 'placed' | 'attached' | 'force' | 'prov' | 'sumK' | 'sumA' | 'avail';
export const COL_PICKS: { value: ColPick; label: string }[] = [
  { value: 'states', label: 'Όσους είναι σε κατάσταση (διάλεξε από κάτω)' }, { value: 'placed', label: 'Τοποθετημένοι (η δύναμη χωρίς τους προσκολλημένους)' }, { value: 'attached', label: 'Προσκολλημένοι' },
  { value: 'force', label: 'Σύνολο δύναμης' }, { value: 'prov', label: 'Προβλέπονται από τη σύνθεση' }, { value: 'sumK', label: 'Σύνολο κωλυομένων' }, { value: 'sumA', label: 'Σύνολο απόντων' }, { value: 'avail', label: 'Διαθέσιμοι (δύναμη μείον απόντες)' }
];
const wholeOf = (col: ColRule, keys: string[], other: string[]): boolean => col.t === 'state' && keys.every(k => k === 'bl' || col.keys.includes(k)) && !col.keys.some(k => other.includes(k));
// η επιλογή που δίνει αυτόν τον κανόνα (σύνολο ολόκληρης ομάδας = «Σύνολο κωλυομένων» / «Σύνολο απόντων»)
export function pickOfCol(col: ColRule, st: Settings): ColPick {
  const kol = kolKeysOf(st.lists), abs = absKeysOf(st.lists); const live = liveCol(col, hkColsOf(st.lists));
  if (wholeOf(live, kol, abs)) return 'sumK'; if (wholeOf(live, abs, kol)) return 'sumA';
  return col.t === 'placed' || col.t === 'attached' || col.t === 'force' || col.t === 'prov' || col.t === 'avail' ? col.t : 'states';
}
// ο κανόνας μιας επιλογής· για 'states' τα κλειδιά που διάλεξε ο χρήστης (κανένα = null)
export function colOfPick(pick: ColPick, keys: string[], st: Settings): ColRule | null {
  if (pick === 'states') return keys.length ? { t: 'state', keys } : null;
  return pick === 'force' ? { t: 'force' } : defaultColRule(pick, hkColsOf(st.lists));
}
export function colText(col: ColRule, st: Settings): string {
  const p = pickOfCol(col, st); if (p !== 'states') return COL_PICKS.find(x => x.value === p)!.label.replace(/ \(.*$/, '');
  return col.t === 'state' ? col.keys.map(k => hkColLabel(k, st.lists)).join(' + ') : col.t === 'sum' ? col.of.map(c => colText(c, st)).join(' + ') : 'Πόστο: ' + (col.t === 'post' ? col.posts.join(', ') : '');
}
export function rowText(row: RowRule, st: Settings): string {
  const all = hkRowList(st.lists); const names = row.keys.length >= all.length && all.every(k => row.keys.includes(k)) ? 'Όλοι' : row.keys.map(k => hkRowLabel(k, st)).join(' + ');
  const tail = [row.who === 'cadre' ? 'μόνο στελέχη' : row.who === 'soldier' ? 'μόνο στρατιώτες' : '', row.origins ? 'προέλευση ' + row.origins.map(o => o.replace(/^origin:/, '')).join('/') : '', row.ranks ? 'βαθμός ' + row.ranks.map(o => o.replace(/^rank:/, '')).join('/') : ''].filter(Boolean);
  return names + (tail.length ? ' (' + tail.join(', ') + ')' : '');
}
