// Έλεγχος υπηρεσιών (Michael, 1/12): ποιες στήλες υπηρεσιών φαίνονται, στη λίστα, στο πλέγμα της οθόνης και στο Excel.
// Δύο επιλογές στο settings.checkCols (προαιρετικό, ό,τι λείπει = όπως πριν): «Μόνο όσες έχουν υπηρεσίες τον μήνα» και «Έντυπο: Αυτό που ισχύει / Όλα».
// Χωρίς επιλογή έντυπου κάθε μέρος κρατά τη δική του προεπιλογή (λίστα: ενεργό έντυπο, Excel: όλα, πλέγμα οθόνης: μόνο Θ, Μ, ΛΥ).
import { blocksOf, everyBlock, type BlockDef, type DutyKind, type Settings } from './domain';
import { norm } from './text';

export type CheckPlace = 'list' | 'grid' | 'excel';
export type CheckFormsUse = 'active' | 'all' | 'none';
const BASE_KINDS: DutyKind[] = ['th', 'mg', 'ly'];

export const checkColsOf = (st: Pick<Settings, 'checkCols'>): { onlyUsed: boolean; forms?: 'active' | 'all' } => ({ onlyUsed: !!st.checkCols?.onlyUsed, forms: st.checkCols?.forms });
export const checkFormsOf = (st: Pick<Settings, 'checkCols'>, place: CheckPlace): CheckFormsUse => st.checkCols?.forms || (place === 'list' ? 'active' : place === 'excel' ? 'all' : 'none');
// Νέα έκδοση υπηρεσίας (BlockDef.of): ίδια στήλη με την αρχική, με το όνομα της αρχικής
const colName = (all: BlockDef[], b: BlockDef) => norm((b.of ? all.find(x => x.id === b.of) || b : b).name);
// οι δικές σου υπηρεσίες που έχουν δική τους στήλη (όχι Θ, Μ, ΛΥ), με το όνομά τους· ίδιο όνομα σε δύο έντυπα = μία στήλη
export function checkOwnCols(st: Settings, forms: CheckFormsUse): { name: string }[] {
  if (forms === 'none') return [];
  const names = new Set<string>(); const all = everyBlock(st);
  for (const b of forms === 'all' ? all : blocksOf(st) || []) if (b.custom && !BASE_KINDS.includes(b.kind)) names.add(colName(all, b));
  return [...names].map(name => ({ name }));
}
// ποια δική υπηρεσία (όνομα στήλης) είναι κάθε μπλοκ (id): για τα σύνολα ανά δική υπηρεσία, όλων των εντύπων
export function checkOwnOf(st: Settings): Map<string, string> {
  const m = new Map<string, string>();
  const all = everyBlock(st);
  for (const b of all) if (b.custom && !BASE_KINDS.includes(b.kind)) m.set(b.id, colName(all, b));
  return m;
}
