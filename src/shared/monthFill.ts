// «Συμπλήρωση μήνα…» (Υπηρεσίες › Θέσεις): οι μέρες κάθε επιλογής και ένα βήμα συμπλήρωσης μίας μέρας.
// Η οθόνη τρέχει τα βήματα μία μέρα τη φορά (με παύση ανάμεσα, για να μένει ζωντανή) και στο τέλος στέλνει ΜΙΑ εντολή
// (fillMonth, commands.ts) με όσα γέμισαν: έτσι όλο το μήνα = μία εγγραφή ιστορικού = μία αναίρεση, ακόμα και με «Σταμάτα».
// Καθαρή λογική: δοκιμάζεται χωρίς οθόνη.
import { addDays, daysBetween, type ISODate } from './dates';
import type { AppState, Cadre, Post } from './domain';
import { capBlock, cadreOnlyOf, dutyBlock, dutyPool, fillDay, fixedIds, postsOn, type FillPlan } from './rules';
import { leavingBlock } from './mode';
import { live } from './ranks';

export const MONTH_MAX = 62;   // μέγιστο «δικό μου διάστημα», σε μέρες
export type MonthKind = 'rest' | 'next' | 'own';
export interface MonthDay { date: ISODate; seats: Record<string, number> }

// πόσες θέσεις της μέρας είναι κενές
export const emptySeats = (s: AppState, d: ISODate): number => { const g = s.guards[d] || {}; return postsOn(s.settings, d).filter(x => !g[x.k]).length; };

const monthEnd = (d: ISODate): ISODate => { const y = +d.slice(0, 4), m = +d.slice(5, 7); return addDays(m === 12 ? (y + 1) + '-01-01' : y + '-' + String(m + 1).padStart(2, '0') + '-01', -1); };
const nextMonthStart = (d: ISODate): ISODate => addDays(monthEnd(d), 1);

// Οι μέρες που θα δουλέψει η συμπλήρωση: ποτέ περασμένες· μέρες χωρίς κενές θέσεις δεν χρειάζονται.
// from/to: το διάστημα (μόνο για «own»). error: γιατί δεν γίνεται.
export function monthRange(s: AppState, kind: MonthKind, today: ISODate, own?: { from?: ISODate; to?: ISODate }): { from: ISODate; to: ISODate; dates: ISODate[]; days: number; error?: string } {
  let from: ISODate, to: ISODate;
  if (kind === 'rest') { from = emptySeats(s, today) > 0 ? today : addDays(today, 1); to = monthEnd(today); }
  else if (kind === 'next') { from = nextMonthStart(today); to = monthEnd(from); }
  else {
    from = own?.from || ''; to = own?.to || '';
    if (!from || !to) return { from, to, dates: [], days: 0, error: 'Διάλεξε από ποια μέρα ως ποια.' };
    if (to < from) return { from, to, dates: [], days: 0, error: 'Η τελευταία μέρα είναι πριν από την πρώτη.' };
    if (daysBetween(from, to) > MONTH_MAX) return { from, to, dates: [], days: 0, error: 'Το διάστημα είναι ως ' + MONTH_MAX + ' μέρες.' };
    if (from < today) from = today;   // οι περασμένες μέρες δεν αγγίζονται
  }
  const dates: ISODate[] = []; let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) { n++; if (emptySeats(s, d) > 0) dates.push(d); }
  return { from, to, dates, days: n };
}

// Ματιά μπροστά (Michael, 3/12: «ίδιος αριθμός για όλους»). Η συμπλήρωση μέρα τη μέρα δεν ξέρει ότι αργότερα λίγοι θα κρατούν όλες τις
// θέσεις (π.χ. όταν ένα γκρουπ φύγει για άδεια): όσοι μένουν έχουν ήδη κάνει το μερίδιό τους και φτάνουν το όριο, ενώ όσοι φεύγουν έκαναν
// λίγες. Εδώ, μία φορά πριν ξεκινήσει: οι μέρες του διαστήματος που μπορεί ο καθένας (καταστάσεις και ώρες τους, εξαιρέσεις, δυνατότητα
// υπηρεσιών, Σ.Ι., αναχώρηση από τη δύναμη) και ένας ίσος στόχος για όλους, ως όσες μέρες μπορεί ο καθένας. Οι μόνιμοι Λ/Υ-Δ/Υ και
// οι θέσεις «Μόνο στελέχη» δεν μετρούν. Η σειρά κάθε μέρας το χρησιμοποιεί (rules.ts planAdj)· οι κανόνες μένουν ίδιοι.
export function monthPlan(s: AppState, dates: ISODate[]): FillPlan | null {
  if (dates.length < 2) return null;
  const fx = fixedIds(s); const fk = s.settings.fixed || {}; const co = cadreOnlyOf(s.settings);
  const people = dutyPool(s).filter(p => !fx.has(p.id)); if (!people.length) return null;
  const st = live(s); const lists = s.settings.lists;
  // ανά μέρα: οι θέσεις που γεμίζουν οι στρατιώτες, σε ομάδες με ίδιους ελέγχους (υπηρεσία, είδος, οπλισμός, ώρες)
  const day = new Map<ISODate, { n: number; cls: Post[] }>();
  for (const d of dates) {
    const ps = postsOn(s.settings, d).filter(x => !co.has(x.k) && !(fk[x.k] && fx.has(fk[x.k]!)));
    const cls = new Map<string, Post>(); for (const x of ps) { const key = [x.block, x.kind, x.armed, x.hrs, x.rot, x.cyc].join('|'); if (!cls.has(key)) cls.set(key, x); }
    day.set(d, { n: ps.length, cls: [...cls.values()] });
  }
  const m: FillPlan['m'] = new Map(); const free = new Map<ISODate, number>();
  for (const p of people) {
    const days: ISODate[] = [];
    for (const d of dates) {
      if (leavingBlock(s, d, p.id)) continue;
      if (day.get(d)!.cls.some(x => !dutyBlock(st, d, p.id, x, lists) && !capBlock(s, d, p.id, x))) { days.push(d); free.set(d, (free.get(d) || 0) + 1); }
    }
    m.set(p.id, { target: 0, days });
  }
  // θέσεις που μπορούν να γεμίσουν: ως όσοι μπορούν εκείνη τη μέρα
  let seats = 0; for (const d of dates) seats += Math.min(day.get(d)!.n, free.get(d) || 0);
  // ίσος στόχος λ, ως όσες μέρες μπορεί ο καθένας: Σ min(μέρες, λ) = θέσεις
  let lo = 0, hi = dates.length;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; let sum = 0; for (const e of m.values()) sum += Math.min(e.days.length, mid); if (sum > seats) hi = mid; else lo = mid; }
  for (const e of m.values()) e.target = Math.min(e.days.length, lo);
  return { dates, m };
}

// Ένα βήμα: η μέρα γεμίζει όπως ακριβώς στην autofillRange (η επόμενη μέρα βλέπει τη νέα κατάσταση)· plan: monthPlan, μία φορά για όλο το διάστημα
export function fillStep(s: AppState, d: ISODate, rooms?: readonly number[] | null, plan?: FillPlan | null): { state: AppState; n: number; empty: number; warn: string[] } {
  const r = fillDay(s, d, rooms, plan);
  return { state: { ...s, guards: r.guards, ...(r.cadreList ? { cadreList: r.cadreList } : {}) }, n: r.n, empty: r.empty.length, warn: r.warn };
}

// Τι να σταλεί στην εντολή: μόνο οι θέσεις που ήταν κενές πριν και γέμισαν
export function monthDays(before: AppState, after: AppState, dates: ISODate[]): { days: MonthDay[]; cadreList?: Cadre[] } {
  const days: MonthDay[] = [];
  for (const date of dates) {
    const b = before.guards[date] || {}, a = after.guards[date] || {}; const seats: Record<string, number> = {};
    for (const k in a) if (!b[k]) seats[k] = a[k];
    if (Object.keys(seats).length) days.push({ date, seats });
  }
  return { days, ...(after.cadreList !== before.cadreList ? { cadreList: after.cadreList } : {}) };
}
