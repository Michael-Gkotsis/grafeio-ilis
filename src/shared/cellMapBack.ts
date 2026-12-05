// Η πίσω σελίδα της ΗΚΑΙ στον χάρτη προτύπου (βήμα 5γ). Κελί `back` = ένα κελί του εντύπου που παίρνει κάτι από την πίσω σελίδα της ΗΚΑΙ της εφαρμογής:
//   ενότητα μεταβολών (BACK_SECS: εγγραφές, διαγραφές, άδειες, ποινές, αιτήσεις, λοιπά): ΕΝΑ κελί = όλες οι γραμμές της μέρας μέσα του, η μία κάτω από την άλλη·
//     ΠΟΛΛΑ κελιά (i = 0, 1, 2… από πάνω προς τα κάτω) = οι γραμμές του εντύπου: κάθε γραμμή κειμένου σε ένα κελί, και μια μεταβολή που δεν χωρά στο πλάτος συνεχίζει
//     στο επόμενο (το δίπλωμα θέλει τα πλάτη των στηλών, άρα οι τιμές βγαίνουν στο main: cellBack.ts)
//   μονό στοιχείο (BACK_ONES: αξιωματικοί υπηρεσίας, Λ/Υ, Δ/Υ, φρουρές, οχήματα, ατυχήματα): ένα κελί, ό,τι γράφει εκεί το έντυπο της εφαρμογής
// Το mapValues (cellMap.ts) δεν δίνει τιμή για αυτά τα κελιά. Η εξαγωγή λέει όσα στοιχεία της μέρας δεν έχουν κελί, εκτός αν ο χρήστης είπε «δεν μπαίνουν σε
// αυτό το έντυπο» (CellMap.skip με κλειδί back:<στοιχείο>). Παλιές εκδόσεις δεν διαβάζουν χάρτη με κελί `back` και δεν τον χρησιμοποιούν.
import type { MapSlot } from './cellMap';
import { hkOn, type Settings } from './domain';

export const BACK_SECS = ['enroll', 'delete', 'leaves', 'punish', 'requests', 'misc'] as const;
export const BACK_ONES = ['off', 'ly', 'lyN', 'dy', 'dyN', 'night', 'day24', 'vType', 'vProv', 'vKin', 'vMaint', 'vDmg', 'accT', 'accP', 'accM'] as const;
export type BackSec = typeof BACK_SECS[number];
export type BackOne = typeof BACK_ONES[number];
export type BackItem = BackSec | BackOne;
export const BACK_ITEMS: readonly BackItem[] = [...BACK_SECS, ...BACK_ONES];
export const isBackItem = (v: unknown): v is BackItem => (BACK_ITEMS as readonly unknown[]).includes(v);
export const isBackSec = (v: unknown): v is BackSec => (BACK_SECS as readonly unknown[]).includes(v);
export type BackSlot = MapSlot & { t: 'back' };
export const isBackSlot = (x: MapSlot): x is BackSlot => x.t === 'back';

export const BACK_LABEL: Record<BackItem, string> = {
  enroll: '1. Εγγραφές', delete: '2. Διαγραφές', leaves: '3. Άδειες', punish: '4. Ποινές', requests: '5. Αιτήσεις', misc: '6. Λοιπά',
  off: 'Αξιωματικοί υπηρεσίας', ly: 'Λ/Υ: βαθμός και όνομα (με το «Λ/Υ:» μπροστά)', lyN: 'Λ/Υ: βαθμός και όνομα', dy: 'Δ/Υ: βαθμός και όνομα (με το «Δ/Υ:» μπροστά)', dyN: 'Δ/Υ: βαθμός και όνομα',
  night: 'Νυκτοφρουρές (αριθμός)', day24: '24ωρες υπηρεσίες (αριθμός)',
  vType: 'Οχήματα: είδος', vProv: 'Οχήματα: προβλέπονται', vKin: 'Οχήματα: σε κίνηση', vMaint: 'Οχήματα: για συντήρηση', vDmg: 'Οχήματα: λόγω βλάβης',
  accT: 'Ατυχήματα: ολικές ζημιές', accP: 'Ατυχήματα: μερικές ζημιές', accM: 'Ατυχήματα: σε άνδρες',
};
// λίγα γράμματα, για τα κελιά της εικόνας
export const BACK_SHORT: Record<BackItem, string> = {
  enroll: 'Εγγραφές', delete: 'Διαγραφές', leaves: 'Άδειες', punish: 'Ποινές', requests: 'Αιτήσεις', misc: 'Λοιπά',
  off: 'Αξκοί υπηρεσίας', ly: 'Λ/Υ', lyN: 'Λ/Υ', dy: 'Δ/Υ', dyN: 'Δ/Υ', night: 'Νυκτοφρουρές', day24: '24ωρες',
  vType: 'Οχήματα: είδος', vProv: 'Οχ.: προβλ.', vKin: 'Οχ.: κίνηση', vMaint: 'Οχ.: συντήρ.', vDmg: 'Οχ.: βλάβη', accT: 'Ατυχ.: ολικές', accP: 'Ατυχ.: μερικές', accM: 'Ατυχ.: άνδρες',
};
export const BACK_GROUPS: { label: string; items: readonly BackItem[] }[] = [
  { label: 'Μεταβολές της μέρας', items: BACK_SECS },
  { label: 'Όργανα υπηρεσίας', items: ['off', 'ly', 'lyN', 'dy', 'dyN'] },
  { label: 'Φρουρές', items: ['night', 'day24'] },
  { label: 'Οχήματα', items: ['vType', 'vProv', 'vKin', 'vMaint', 'vDmg'] },
  { label: 'Ατυχήματα', items: ['accT', 'accP', 'accM'] },
];
// «Λ/Υ» με ή χωρίς το «Λ/Υ:» μπροστά είναι το ίδιο στοιχείο για το «έχει κελί;»
const SAME: Partial<Record<BackItem, BackItem>> = { lyN: 'ly', dyN: 'dy' };
export const backKey = (item: BackItem): BackItem => SAME[item] || item;

export const BACK_SKIP = 'back:';   // κλειδί του CellMap.skip: το στοιχείο δεν μπαίνει σε αυτό το έντυπο
export const backSkipped = (skip: string[] | undefined): Set<BackItem> => new Set((skip || []).filter(k => k.startsWith(BACK_SKIP)).map(k => k.slice(BACK_SKIP.length)).filter(isBackItem));

const rc = (ref: string) => { const m = /^([A-Z]+)(\d+)$/.exec(ref)!; return { r: Number(m[2]), c: m[1].split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) }; };
const byPlace = (a: string, b: string) => { const x = rc(a), y = rc(b); return x.r - y.r || x.c - y.c; };
// Τα κελιά που διάλεξε ο χρήστης για ένα στοιχείο. Ενότητα: τα κελιά συνεχίζουν μετά τα κελιά που έχει ήδη (από πάνω προς τα κάτω). Μονό στοιχείο: μόνο το πρώτο κελί.
export function backSlots(slots: MapSlot[], refs: string[], item: BackItem): MapSlot[] {
  const sorted = [...refs].sort(byPlace);
  if (!isBackSec(item)) return sorted.slice(0, 1).map((ref): MapSlot => ({ ref, t: 'back', item, i: 0 }));
  const own = new Set(refs); let i = 0; for (const x of slots) if (x.t === 'back' && x.item === item && (x.sheet || !own.has(x.ref))) i = Math.max(i, x.i + 1);
  return sorted.map((ref, j): MapSlot => ({ ref, t: 'back', item, i: i + j }));
}
// Ένα μονό στοιχείο έχει ένα κελί: όταν μπαίνει σε νέο κελί, το παλιό του βγαίνει από τον χάρτη (refs = τα παλιά κελιά που φεύγουν)
export const backOld = (slots: MapSlot[], add: MapSlot[]): MapSlot[] => slots.filter(x => x.t === 'back' && !isBackSec(x.item) && add.some(y => y.t === 'back' && backKey(y.item) === backKey(x.item) && (y.ref !== x.ref || (y.sheet || '') !== (x.sheet || ''))));

export interface BackSum { item: BackItem; label: string; cells: number }
// για τη σύνοψη της οθόνης: τι έχει ο χάρτης από την πίσω σελίδα (σε όλα τα φύλλα) και με πόσα κελιά
export function backSums(slots: MapSlot[]): BackSum[] {
  const n = new Map<BackItem, number>(); for (const x of slots) if (x.t === 'back') n.set(x.item, (n.get(x.item) || 0) + 1);
  return BACK_ITEMS.filter(k => n.has(k)).map(item => ({ item, label: BACK_LABEL[item], cells: n.get(item)! }));
}
// τα στοιχεία χωρίς κελί και χωρίς «δεν μπαίνει» (μόνο οι ενότητες και ό,τι γράφει πάντα το έντυπο της εφαρμογής: «Λ/Υ» και «Δ/Υ» μετρούν με όποια από τις δύο μορφές)
export function backMissing(slots: MapSlot[], skip: string[] | undefined): BackItem[] {
  const have = new Set<BackItem>(); for (const x of slots) if (x.t === 'back') have.add(backKey(x.item)); const no = backSkipped(skip);
  return BACK_ITEMS.filter(k => backKey(k) === k && !have.has(k) && !no.has(k));
}
// όσα η μονάδα έχει κλείσει στις ρυθμίσεις της ΗΚΑΙ (φρουρές, οχήματα, ατυχήματα): η εφαρμογή δεν τα γράφει ποτέ, άρα η οθόνη δεν τα λέει «χωρίς κελί»
export const backOff = (st: Settings): BackItem[] => [...(hkOn(st, 'grd') ? [] : ['night', 'day24'] as const), ...(hkOn(st, 'veh') ? [] : ['vType', 'vProv', 'vKin', 'vMaint', 'vDmg'] as const), ...(hkOn(st, 'acc') ? [] : ['accT', 'accP', 'accM'] as const)];
// ποια γραμμή της ενότητας είναι ένα κελί (χωρίς κενά, όπως το listRank των λιστών)
export function backRank(slots: MapSlot[]): (x: { item: BackItem; i: number }) => number {
  const by = new Map<BackItem, number[]>();
  for (const x of slots) if (x.t === 'back') { const l = by.get(x.item) || []; if (!l.includes(x.i)) l.push(x.i); by.set(x.item, l); }
  for (const l of by.values()) l.sort((a, b) => a - b);
  return x => Math.max(0, (by.get(x.item) || []).indexOf(x.i));
}
export function backSlotLabel(x: BackSlot, slots?: MapSlot[]): string {
  const many = !!slots && isBackSec(x.item) && slots.filter(y => y.t === 'back' && y.item === x.item).length > 1;
  return 'Πίσω σελίδα: ' + BACK_LABEL[x.item] + (many ? ' · γραμμή ' + (backRank(slots!)(x) + 1) : '');
}
