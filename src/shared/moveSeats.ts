// «Κίνηση δύναμης…» (Michael, 4/12): ποιες θέσεις υπηρεσιών αδειάζει η κίνηση. Δεν ξαναγράφει τους κανόνες: τρέχει την ίδια εντολή addMove σε αντίγραφο
// και βλέπει ποιες θέσεις του στρατιώτη λείπουν μετά. Για κίνηση που θα γίνει αργότερα τρέχει με «σήμερα» = την ημέρα της, γιατί τότε αδειάζουν οι θέσεις.
import type { ISODate } from './dates';
import type { AppState } from './domain';
import { apply, type Command } from './commands';
import { postBy } from './rules';

export interface MoveSeat { date: ISODate; k: string; label: string }
export function moveSeats(s: AppState, cmd: Extract<Command, { t: 'addMove' }>, today: ISODate): MoveSeat[] {
  if (cmd.dir !== 'out') return [];
  let next: AppState;
  try { next = apply(s, cmd, { today: cmd.on > today ? cmd.on : today, newId: () => 'sim' }).state; } catch { return []; }
  const out: MoveSeat[] = [];
  for (const d of Object.keys(s.guards)) {
    if (d < today) continue;
    for (const [k, pid] of Object.entries(s.guards[d])) if (pid === cmd.pid && next.guards[d]?.[k] !== pid) out.push({ date: d, k, label: postBy(s, k)?.label || k });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label, 'el'));
}
