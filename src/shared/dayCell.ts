// Το κελί μιας μέρας στον «Έλεγχο υπηρεσιών» (Michael, 1/12): ένας κανόνας για την οθόνη (renderer/sheets.ts checkSheet) και το Excel
// (main/excel.ts dutyCheck), ώστε να μη διαφέρουν ποτέ. Πρώτα η υπηρεσία της μέρας (οι κωδικοί θέσεων, ήδη έτοιμοι από τον καλούντα),
// αλλιώς ο λόγος απουσίας (Κ.Α, ΑΝ.ΑΔ, Ε.Υ…· μέρα προαναχώρησης: ΠΡΟΑΝ.), αλλιώς κενό.
// Εδώ θα μπει και ο κωδικός του λόγου κίνησης (μετάθεση, σχολείο…) όταν έρθει η αλλαγή «Λόγοι κίνησης»: μετά τον λόγο απουσίας (moveCode).
import type { ISODate } from './dates';
import type { AppState, Status } from './domain';
import { absCode } from './ranks';
import { dutyMin, statusesFrom } from './rules';
import { PRE_CODE, isPreDay } from './hours';
import { imerCode } from './imer';

export interface DayCellOut { text: string; abs: boolean }
// ls: live(s), μία φορά για όλο το πλέγμα (όχι ανά κελί)· duty: οι κωδικοί υπηρεσίας της μέρας ενωμένοι με «/» (κενό αν δεν έχει)
export function dayCell(s: Pick<AppState, 'settings'>, ls: Status[], pid: number, d: ISODate, duty: string | undefined): DayCellOut {
  if (duty) return { text: duty, abs: false };
  const st = statusesFrom(ls, pid, d, dutyMin(s.settings)).find(t => absCode(t, s.settings.lists));
  if (st) return { text: isPreDay(st, d) ? imerCode(s.settings, PRE_CODE) : absCode(st, s.settings.lists)!, abs: true };
  return { text: '', abs: false };   // εδώ: moveCode (λόγος κίνησης)
}
