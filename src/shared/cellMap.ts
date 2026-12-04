// Χάρτης προτύπου (Michael, 4/12): για ένα έντυπο άλλης μονάδας η εφαρμογή κρατά ΤΙ μπαίνει σε ΚΑΘΕ κελί (settings.cellMaps).
// Ο χάρτης φτιάχνεται μία φορά· η εξαγωγή γράφει μόνο αυτά τα κελιά (main/cellFill.ts) και δεν διαβάζει ξανά τις λέξεις του εντύπου,
// οπότε η διάταξη (οριζόντια, κάθετα, δύο πίνακες, λέξεις της μονάδας) δεν παίζει ρόλο.
//   count = πλήθος ατόμων: γραμμές της ΗΚΑΙ (μία ή πολλές) × τι μετριέται, με τους κανόνες του hkRules.ts (ίδιοι αριθμοί με το hkaiCounts)
//   seat  = το άτομο μιας θέσης υπηρεσίας της μέρας (guards[date][k]) και ποιο κομμάτι του γράφεται
// hash = sha1 του αρχείου για το οποίο φτιάχτηκε ο χάρτης: άλλο αρχείο (ή το ίδιο αλλαγμένο) δεν γεμίζει με αυτόν.
// done = ο χρήστης απάντησε για όλα· χάρτης που δεν είναι έτοιμος δεν γράφει τίποτα.
import { fullName, hkOn, type AppState, type Phase, type Settings } from './domain';
import type { ISODate } from './dates';
import { asColRule, asRowRule, HkEngine, type ColRule, type RowRule } from './hkRules';
import { buildLexicon } from './lexicon';
import { rankTxt } from './ranks';
import { hkaiClassify, seatMap } from './rules';

export const SEAT_PARTS = ['who', 'name', 'last', 'first', 'rank'] as const;   // who = βαθμός + ονοματεπώνυμο
export type SeatPart = typeof SEAT_PARTS[number];
// ref: κελί «E10»· sheet: μόνο όταν το κελί είναι σε άλλο φύλλο από του χάρτη· zero: γράφει 0 αντί για κενό
export type MapSlot = { ref: string; sheet?: string } & (
  | { t: 'count'; row: RowRule; col: ColRule; zero?: boolean }
  | { t: 'seat'; k: string; part: SeatPart });
export interface CellMap { id: string; kind: 'hkai' | 'services'; phase?: Phase; name: string; sheet: string; hash: string; done: boolean; slots: MapSlot[] }

const CELL_REF = /^[A-Z]{1,3}[1-9]\d{0,6}$/;
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
function asSlot(x: unknown): MapSlot | null {
  if (!isObj(x) || typeof x.ref !== 'string' || !CELL_REF.test(x.ref)) return null;
  const at = { ref: x.ref, ...(typeof x.sheet === 'string' && x.sheet ? { sheet: x.sheet } : {}) };
  if (x.t === 'count') { const row = asRowRule(x.row), col = asColRule(x.col); return row && col ? { ...at, t: 'count', row, col, ...(x.zero === true ? { zero: true } : {}) } : null; }
  if (x.t === 'seat') return typeof x.k === 'string' && x.k && SEAT_PARTS.includes(x.part as SeatPart) ? { ...at, t: 'seat', k: x.k, part: x.part as SeatPart } : null;
  return null;
}
// Οι χάρτες των ρυθμίσεων, μόνο όσοι διαβάζονται ολόκληροι: χάρτης με έστω ένα χαλασμένο κελί (ή από νεότερη έκδοση) δεν χρησιμοποιείται καθόλου
export function cellMapsOf(st: Pick<Settings, 'cellMaps'>): CellMap[] {
  const out: CellMap[] = [];
  for (const m of Array.isArray(st.cellMaps) ? st.cellMaps as unknown[] : []) {
    if (!isObj(m) || typeof m.id !== 'string' || (m.kind !== 'hkai' && m.kind !== 'services') || typeof m.sheet !== 'string' || typeof m.hash !== 'string' || !m.hash || !Array.isArray(m.slots)) continue;
    const slots = m.slots.map(asSlot); if (slots.some(x => !x)) continue;
    out.push({ id: m.id, kind: m.kind, ...(typeof m.phase === 'string' ? { phase: m.phase } : {}), name: typeof m.name === 'string' ? m.name : '', sheet: m.sheet, hash: m.hash, done: m.done === true, slots: slots as MapSlot[] });
  }
  return out;
}
// Ο χάρτης αυτού του αρχείου (hash) για το έντυπο· οι υπηρεσίες έχουν χάρτη ανά φάση (άλλες θέσεις)
export const cellMapFor = (st: Pick<Settings, 'cellMaps'>, kind: CellMap['kind'], hash: string, phase?: Phase): CellMap | null =>
  cellMapsOf(st).find(m => m.kind === kind && m.hash === hash && (kind !== 'services' || m.phase === phase)) || null;

export interface SlotValue { sheet: string; ref: string; value: string | number | null }   // null = το κελί αδειάζει
// Η τιμή κάθε κελιού του χάρτη για τη μέρα
export function mapValues(s: AppState, d: ISODate, m: CellMap): SlotValue[] {
  let eng: HkEngine | null = null;
  const engine = () => (eng ||= new HkEngine(hkaiClassify(s, d), buildLexicon({ lists: s.settings.lists }), hkOn(s.settings, 'prov') ? s.settings.hkai?.prov || {} : {}));
  const pm = seatMap(s); const g = s.guards[d] || {};
  return m.slots.map(x => {
    const at = { sheet: x.sheet || m.sheet, ref: x.ref };
    if (x.t === 'count') { const n = engine().count(x.row, x.col); return { ...at, value: n || (x.zero ? 0 : null) }; }
    const p = g[x.k] != null ? pm.get(g[x.k] as number) : undefined;
    if (!p) return { ...at, value: null };
    return { ...at, value: x.part === 'who' ? (rankTxt(p) + ' ' + fullName(p)).trim() : x.part === 'name' ? fullName(p) : x.part === 'last' ? p.last : x.part === 'first' ? p.first : rankTxt(p) };
  });
}
// Θέσεις με άτομο τη μέρα αυτή που ο χάρτης δεν έχει κελί για το όνομά τους (keys: οι θέσεις της φάσης): η εξαγωγή το λέει, δεν το κρύβει
export function seatsWithoutCell(s: AppState, d: ISODate, m: CellMap, keys: string[]): string[] {
  const named = new Set<string>(); for (const x of m.slots) if (x.t === 'seat' && x.part !== 'rank') named.add(x.k);
  const pm = seatMap(s); const g = s.guards[d] || {};
  return keys.filter(k => g[k] != null && pm.has(g[k] as number) && !named.has(k));
}
