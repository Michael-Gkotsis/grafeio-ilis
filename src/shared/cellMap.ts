// Χάρτης προτύπου (Michael, 4/12): για ένα έντυπο άλλης μονάδας η εφαρμογή κρατά ΤΙ μπαίνει σε ΚΑΘΕ κελί (settings.cellMaps).
// Ο χάρτης φτιάχνεται μία φορά· η εξαγωγή γράφει μόνο αυτά τα κελιά (main/cellFill.ts) και δεν διαβάζει ξανά τις λέξεις του εντύπου,
// οπότε η διάταξη (οριζόντια, κάθετα, δύο πίνακες, λέξεις της μονάδας) δεν παίζει ρόλο.
//   count = πλήθος ατόμων: γραμμές της ΗΚΑΙ (μία ή πολλές) × τι μετριέται, με τους κανόνες του hkRules.ts (ίδιοι αριθμοί με το hkaiCounts)
//   seat  = το άτομο μιας θέσης υπηρεσίας της μέρας (guards[date][k]) και ποιο κομμάτι του γράφεται
//   text  = κείμενο του εντύπου που αλλάζει με τη μέρα (τίτλος «ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ {dateLong}»): οι λέξεις {date} {dateLong} {weekday} γίνονται η μέρα
//   list  = το i-οστό άτομο μιας κατάστασης (st:NOS, st:APS… όπως οι λίστες του unitLists.ts): λίστα ατόμων κάτω από τις υπηρεσίες, ένα κελί ανά γραμμή
// hash = sha1 του αρχείου για το οποίο φτιάχτηκε ο χάρτης: άλλο αρχείο (ή το ίδιο αλλαγμένο) δεν γεμίζει με αυτόν.
// done = ο χρήστης απάντησε για όλα· χάρτης που δεν είναι έτοιμος δεν γράφει τίποτα.
// skip = θέσεις υπηρεσίας που ο χρήστης είπε «δεν μπαίνει σε αυτό το έντυπο»: η εξαγωγή δεν προειδοποιεί για αυτές.
import { fullName, hkOn, type AppState, type Person, type Phase, type Settings } from './domain';
import { DOW_FULL, dmy, parseD, type ISODate } from './dates';
import { asColRule, asRowRule, HkEngine, type ColRule, type RowRule } from './hkRules';
import { buildLexicon } from './lexicon';
import { rankTxt } from './ranks';
import { hkaiClassify, seatMap } from './rules';
import { STATE_TARGETS, stateWho } from './unitLists';

export const SEAT_PARTS = ['who', 'name', 'last', 'first', 'rank'] as const;   // who = βαθμός + ονοματεπώνυμο
export type SeatPart = typeof SEAT_PARTS[number];
// ref: κελί «E10»· sheet: μόνο όταν το κελί είναι σε άλλο φύλλο από του χάρτη· zero: γράφει 0 αντί για κενό
export type MapSlot = { ref: string; sheet?: string } & (
  | { t: 'count'; row: RowRule; col: ColRule; zero?: boolean }
  | { t: 'seat'; k: string; part: SeatPart }
  | { t: 'text'; text: string }
  | { t: 'list'; state: string; i: number; part: SeatPart });
export interface CellMap { id: string; kind: 'hkai' | 'services'; phase?: Phase; name: string; sheet: string; hash: string; done: boolean; slots: MapSlot[]; skip?: string[] }

const CELL_REF = /^[A-Z]{1,3}[1-9]\d{0,6}$/;
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
function asSlot(x: unknown): MapSlot | null {
  if (!isObj(x) || typeof x.ref !== 'string' || !CELL_REF.test(x.ref)) return null;
  const at = { ref: x.ref, ...(typeof x.sheet === 'string' && x.sheet ? { sheet: x.sheet } : {}) };
  if (x.t === 'count') { const row = asRowRule(x.row), col = asColRule(x.col); return row && col ? { ...at, t: 'count', row, col, ...(x.zero === true ? { zero: true } : {}) } : null; }
  if (x.t === 'seat') return typeof x.k === 'string' && x.k && SEAT_PARTS.includes(x.part as SeatPart) ? { ...at, t: 'seat', k: x.k, part: x.part as SeatPart } : null;
  if (x.t === 'text') return typeof x.text === 'string' && x.text.trim() ? { ...at, t: 'text', text: x.text } : null;
  if (x.t === 'list') return typeof x.state === 'string' && STATE_TARGETS.some(t => t.value === x.state) && Number.isInteger(x.i) && (x.i as number) >= 0 && SEAT_PARTS.includes(x.part as SeatPart) ? { ...at, t: 'list', state: x.state, i: x.i as number, part: x.part as SeatPart } : null;
  return null;
}
// Οι χάρτες των ρυθμίσεων, μόνο όσοι διαβάζονται ολόκληροι: χάρτης με έστω ένα χαλασμένο κελί (ή από νεότερη έκδοση) δεν χρησιμοποιείται καθόλου
export function cellMapsOf(st: Pick<Settings, 'cellMaps'>): CellMap[] {
  const out: CellMap[] = [];
  for (const m of Array.isArray(st.cellMaps) ? st.cellMaps as unknown[] : []) {
    if (!isObj(m) || typeof m.id !== 'string' || (m.kind !== 'hkai' && m.kind !== 'services') || typeof m.sheet !== 'string' || typeof m.hash !== 'string' || !m.hash || !Array.isArray(m.slots)) continue;
    const slots = m.slots.map(asSlot); if (slots.some(x => !x)) continue;
    out.push({ id: m.id, kind: m.kind, ...(typeof m.phase === 'string' ? { phase: m.phase } : {}), name: typeof m.name === 'string' ? m.name : '', sheet: m.sheet, hash: m.hash, done: m.done === true, slots: slots as MapSlot[], ...(Array.isArray(m.skip) && m.skip.length ? { skip: m.skip.filter((k): k is string => typeof k === 'string') } : {}) });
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
// Η τιμή κάθε κελιού του χάρτη για τη μέρα
export function mapValues(s: AppState, d: ISODate, m: CellMap): SlotValue[] {
  let eng: HkEngine | null = null;
  const engine = () => (eng ||= new HkEngine(hkaiClassify(s, d), buildLexicon({ lists: s.settings.lists }), hkOn(s.settings, 'prov') ? s.settings.hkai?.prov || {} : {}));
  const pm = seatMap(s); const g = s.guards[d] || {};
  const lists = new Map<string, Person[]>(); const who = (st: string) => { let v = lists.get(st); if (!v) { v = stateWho(s, d, st); lists.set(st, v); } return v; };
  return m.slots.map(x => {
    const at = { sheet: x.sheet || m.sheet, ref: x.ref };
    if (x.t === 'count') { const n = engine().count(x.row, x.col); return { ...at, value: n || (x.zero ? 0 : null) }; }
    if (x.t === 'text') return { ...at, value: mapText(x.text, d) };
    const p = x.t === 'list' ? who(x.state)[x.i] : g[x.k] != null ? pm.get(g[x.k] as number) : undefined;
    return { ...at, value: p ? partOf(p, x.part) : null };
  });
}
// Καταστάσεις με περισσότερα άτομα τη μέρα αυτή από όσα κελιά ονόματος έχει ο χάρτης: [κατάσταση, άτομα, κελιά]. Η εξαγωγή το λέει.
export function listsOver(s: AppState, d: ISODate, m: CellMap): { state: string; label: string; people: number; cells: number }[] {
  const cells = new Map<string, Set<number>>();
  for (const x of m.slots) if (x.t === 'list' && x.part !== 'rank') cells.set(x.state, (cells.get(x.state) || new Set<number>()).add(x.i));
  return [...cells].map(([state, is]) => ({ state, label: STATE_TARGETS.find(t => t.value === state)?.label || state, people: stateWho(s, d, state).length, cells: is.size })).filter(x => x.people > x.cells);
}
// Θέσεις με άτομο τη μέρα αυτή που ο χάρτης δεν έχει κελί για το όνομά τους (keys: οι θέσεις της φάσης): η εξαγωγή το λέει, δεν το κρύβει
export function seatsWithoutCell(s: AppState, d: ISODate, m: CellMap, keys: string[]): string[] {
  const named = new Set<string>(m.skip || []); for (const x of m.slots) if (x.t === 'seat' && x.part !== 'rank') named.add(x.k);
  const pm = seatMap(s); const g = s.guards[d] || {};
  return keys.filter(k => g[k] != null && pm.has(g[k] as number) && !named.has(k));
}
