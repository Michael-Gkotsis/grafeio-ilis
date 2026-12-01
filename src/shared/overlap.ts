// Επικάλυψη αδειών (Michael, 28/11): όταν δύο καταστάσεις απουσίας του ίδιου ατόμου πέφτουν στις ίδιες μέρες, στα πλέγματα φαίνεται η μία
// (Status.top, rules.ts statusesOn). Εδώ βρίσκονται οι επικαλύψεις που ισχύουν ακόμα, για το πλαίσιο της οθόνης Άδειες.
// Απουσία = άδεια (κανονική, τιμητική, αναρρωτική) ή νοσοκομείο, και οι μέρες προαναχώρησης. Υπηρεσίες και έξοδοι δεν αλλάζουν:
// και οι δύο καταστάσεις τον κρατούν απόντα.
import { TYPES, type Status } from './domain';
import { statusesOn } from './rules';
import type { ISODate } from './dates';

const OPEN_END: ISODate = '9999-12-31';
export const isAbsence = (x: Pick<Status, 'type'>) => TYPES[x.type].cat === 'abs' || x.type === 'NOS';
export interface Overlap { pid: number; from: ISODate; to: ISODate; list: Status[] }   // list: πρώτη αυτή που φαίνεται στα πλέγματα
const endOf = (x: Pick<Status, 'to' | 'open'>) => (x.open ? OPEN_END : x.to);

// Ζευγάρια καταστάσεων απουσίας του ίδιου ατόμου που επικαλύπτονται και δεν έχουν λήξει (σε μέρες από σήμερα και μετά)
export function overlapsOf(statuses: Status[], today: ISODate): Overlap[] {
  const byPid = new Map<number, Status[]>();
  for (const x of statuses) if (!x.pending && isAbsence(x) && endOf(x) >= today) { const l = byPid.get(x.pid); if (l) l.push(x); else byPid.set(x.pid, [x]); }
  const out: Overlap[] = [];
  for (const [pid, l] of byPid) {
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const a = l[i], b = l[j];
      const from = a.from > b.from ? a.from : b.from, e = endOf(a) < endOf(b) ? endOf(a) : endOf(b);
      if (from > e) continue;
      const day = from > today ? from : today;
      const first = statusesOn(statuses, pid, day).filter(x => x === a || x === b);
      out.push({ pid, from, to: e === OPEN_END ? day : e, list: first.length === 2 ? first : [a, b] });
    }
  }
  return out.sort((x, y) => x.from.localeCompare(y.from) || x.pid - y.pid);
}
