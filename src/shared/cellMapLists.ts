// Οι λίστες ονομάτων του «Χάρτη προτύπου» (βήμα 5, Michael 4/12): ποια άτομα έχει μια λίστα τη μέρα του εντύπου και τι γράφει κάθε στήλη της.
//   πηγές:  st:NOS… = όσοι είναι σε μια κατάσταση (unitLists.ts STATE_TARGETS) · out:OUT / out:STAY = οι εξοδούχοι και οι παραμένοντες της μέρας (outsStay.ts,
//           με τους «Αυτόματους εξοδούχους» όταν είναι ανοιχτοί, όπως το έντυπο Εξοδούχων) · room:3 = οι στρατιώτες του θαλάμου 3 που είναι στη δύναμη τη μέρα αυτή
//   στήλες: εκτός από βαθμό και όνομα (cellMap.ts SEAT_PARTS): α/α, Ο/Σ, πατρώνυμο, θάλαμος, τηλέφωνο, ΑΣΜ, Σ.Ι., Ίλη / Λόχος, από, έως, παρατηρήσεις
// Μόνο καθαρές συναρτήσεις: τίποτα εδώ δεν γράφει σε αρχείο. Έκδοση της εφαρμογής πριν από το βήμα 5 δεν διαβάζει χάρτη με τέτοια λίστα ή στήλη και δεν τον
// χρησιμοποιεί καθόλου (cellMap.ts cellMapsOf), όπως και με τις νέες γραμμές του βήματος 4β.
import { roomCfg, type AppState, type Person, type Settings } from './domain';
import { dmy, type ISODate } from './dates';
import { withAutoOuts } from './autoOut';
import { byName } from './hkaiText';
import { outsAndStay, outsNote } from './outsStay';
import { statusLbl } from './ranks';
import { strengthOn } from './rules';
import { upper } from './text';
import { STATE_TARGETS, stateHits } from './unitLists';

export const OUT_LISTS = [{ value: 'out:OUT', label: 'Εξοδούχοι' }, { value: 'out:STAY', label: 'Παραμένοντες' }] as const;
const ROOM = /^room:([1-9]\d?)$/;
export const roomOf = (state: string): number | null => { const m = ROOM.exec(state); return m ? Number(m[1]) : null; };
export const isListState = (v: unknown): v is string => typeof v === 'string' && (STATE_TARGETS.some(t => t.value === v) || OUT_LISTS.some(t => t.value === v) || ROOM.test(v));
export const listLabel = (state: string): string => STATE_TARGETS.find(t => t.value === state)?.label || OUT_LISTS.find(t => t.value === state)?.label || (roomOf(state) != null ? 'Θάλαμος ' + roomOf(state) : state);
// οι λίστες που προσφέρει η οθόνη, σε ομάδες (οι θάλαμοι: όσοι έχουν οι Ρυθμίσεις)
export function listGroups(st: Pick<Settings, 'rooms'>): { label: string; items: { value: string; label: string }[] }[] {
  const rooms = Array.from({ length: Math.max(0, Math.min(99, roomCfg(st).n)) }, (_, i) => ({ value: 'room:' + (i + 1), label: 'Θάλαμος ' + (i + 1) }));
  return [{ label: 'Εξοδούχοι', items: [...OUT_LISTS] }, { label: 'Καταστάσεις', items: STATE_TARGETS.map(t => ({ value: t.value, label: t.label })) }, { label: 'Θάλαμοι', items: rooms }];
}

export const MORE_PARTS = ['aa', 'spec', 'father', 'room', 'phone', 'asm', 'si', 'sub', 'from', 'to', 'note'] as const;
export type MorePart = typeof MORE_PARTS[number];
export const MORE_LABEL: Record<MorePart, string> = { aa: 'Α/Α (1, 2, 3…)', spec: 'Ο/Σ (ειδικότητα)', father: 'Πατρώνυμο', room: 'Θάλαμος', phone: 'Τηλέφωνο', asm: 'ΑΣΜ', si: 'Σ.Ι.', sub: 'Ίλη / Λόχος', from: 'Από (ημερομηνία)', to: 'Έως (ημερομηνία)', note: 'Παρατηρήσεις' };
export const isMorePart = (v: unknown): v is MorePart => (MORE_PARTS as readonly unknown[]).includes(v);

// ένα άτομο μιας λίστας: από / έως = οι μέρες της κατάστασης που το βάζει στη λίστα (μόνο στις καταστάσεις)· note = η παρατήρηση που γράφει και το έντυπο της εφαρμογής
export interface ListRow { p: Person; from: string; to: string; note: string }
export function listRows(s: AppState, d: ISODate, state: string): ListRow[] {
  if (state === 'out:OUT' || state === 'out:STAY') {
    const a = withAutoOuts(s, d); const { outs, stay } = outsAndStay(a, d);
    return state === 'out:OUT' ? outs.map(x => ({ p: x.p, from: '', to: '', note: outsNote(a, d, x.p.id, x.st) })) : stay.map(x => ({ p: x.p, from: '', to: '', note: x.note }));
  }
  const room = roomOf(state);
  if (room != null) return strengthOn(s, d).filter(p => p.room === room).sort(byName).map(p => ({ p, from: '', to: '', note: '' }));
  return stateHits(s, d, state).map(({ p, st }) => ({ p, from: dmy(st.from), to: st.open ? '' : dmy(st.to), note: upper(statusLbl(st, s.settings.lists)) }));
}
// τι γράφει μια από τις νέες στήλες για το n-οστό άτομο (από 0) της λίστας· '' = το κελί βγαίνει άδειο
export function morePart(x: ListRow, part: MorePart, n: number): string | number {
  const p = x.p;
  switch (part) {
    case 'aa': return n + 1;
    case 'spec': return p.spec || '';
    case 'father': return p.father || '';
    case 'room': return p.room ?? '';
    case 'phone': return p.phone || '';
    case 'asm': return p.asm || '';
    case 'si': return p.si || '';
    case 'sub': return p.sub || '';
    case 'from': return x.from;
    case 'to': return x.to;
    default: return x.note;
  }
}
