// «Συμπλήρωση μήνα…» (Υπηρεσίες › Θέσεις): οι μέρες κάθε επιλογής και ένα βήμα συμπλήρωσης μίας μέρας.
// Η οθόνη τρέχει τα βήματα μία μέρα τη φορά (με παύση ανάμεσα, για να μένει ζωντανή) και στο τέλος στέλνει ΜΙΑ εντολή
// (fillMonth, commands.ts) με όσα γέμισαν: έτσι όλο το μήνα = μία εγγραφή ιστορικού = μία αναίρεση, ακόμα και με «Σταμάτα».
// Καθαρή λογική: δοκιμάζεται χωρίς οθόνη.
import { addDays, daysBetween, type ISODate } from './dates';
import type { AppState, Cadre } from './domain';
import { fillDay, postsOn } from './rules';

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

// Ένα βήμα: η μέρα γεμίζει όπως ακριβώς στην autofillRange (η επόμενη μέρα βλέπει τη νέα κατάσταση· ματιά μπροστά: rules.ts monthPlan)
export function fillStep(s: AppState, d: ISODate, rooms?: readonly number[] | null): { state: AppState; n: number; empty: number; warn: string[] } {
  const r = fillDay(s, d, rooms);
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
