// Το κελί μιας μέρας στον «Έλεγχο υπηρεσιών» (Michael, 1/12): ένας κανόνας για την οθόνη (renderer/sheets.ts checkSheet) και το Excel
// (main/excel.ts dutyCheck), ώστε να μη διαφέρουν ποτέ. Πρώτα η υπηρεσία της μέρας (οι κωδικοί θέσεων, ήδη έτοιμοι από τον καλούντα),
// αλλιώς ο λόγος απουσίας (Κ.Α, ΑΝ.ΑΔ, Ε.Υ…· μέρα προαναχώρησης: ΠΡΟΑΝ.), αλλιώς κενό.
// Ο κωδικός του λόγου κίνησης (σχολείο, μετάθεση…) είναι κι αυτός εδώ (Michael, 1/12): όποιος μένει σε δύναμη έχει κατάσταση APS με τον λόγο (absCode),
// όποιος βγήκε εκτός δύναμης «-» ή τον κωδικό του λόγου, ακόμα και αφού γυρίσει (outCell, από το ιστορικό κινήσεων). Εκτός δύναμης νικά κάθε άλλο, όπως στο Ημερολόγιο κωλυομένων.
import type { ISODate } from './dates';
import type { AppState, Person, Status } from './domain';
import { absCode, apsMove } from './ranks';
import { dutyMin, statusesFrom } from './rules';
import { PRE_CODE, isPreDay } from './hours';
import { imerCode, outCell } from './imer';

export interface DayCellOut { text: string; abs: boolean; move?: true }   // move: κωδικός λόγου κίνησης (ή «-» εκτός δύναμης)
// ls: live(s), μία φορά για όλο το πλέγμα (όχι ανά κελί)· duty: οι κωδικοί υπηρεσίας της μέρας ενωμένοι με «/» (κενό αν δεν έχει)
// p: ο στρατιώτης (για τις μέρες εκτός δύναμης)· χωρίς αυτόν (στέλεχος) δεν ελέγχεται
export function dayCell(s: Pick<AppState, 'settings'>, ls: Status[], pid: number, d: ISODate, duty: string | undefined, p?: Person): DayCellOut {
  if (duty) return { text: duty, abs: false };
  const oc = p && !p.cid ? outCell(s, p, d) : null; if (oc) return { text: oc.code, abs: true, move: true };
  const st = statusesFrom(ls, pid, d, dutyMin(s.settings)).find(t => absCode(t, s.settings.lists));
  if (st) return { text: isPreDay(st, d) ? imerCode(s.settings, PRE_CODE) : absCode(st, s.settings.lists)!, abs: true, ...(apsMove(st, s.settings.lists) ? { move: true as const } : {}) };
  return { text: '', abs: false };
}
// Οι στρατιώτες του Ελέγχου υπηρεσιών ενός μήνα (E2, Michael 1/12): όσοι είναι σε δύναμη σήμερα και όσοι βγήκαν εκτός δύναμης αλλά ήταν σε δύναμη έστω μία μέρα του μήνα
// (οι μέρες που λείπουν γράφονται «-» ή με τον κωδικό του λόγου). Η σειρά μένει δουλειά του καλούντα.
export const monthPeople = (s: Pick<AppState, 'people' | 'settings'>, days: ISODate[]): Person[] => s.people.filter(p => p.active || (!!p.outOn && days.some(d => !outCell(s, p, d))));
