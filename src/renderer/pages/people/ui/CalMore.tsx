// «Ημερολόγιο μήνα» in a narrow window: the controls of the month bar go in «Περισσότερα».
// Purpose: `CalMore` = the menu with «Ανταλλαγή υπηρεσιών», the Excel and the print, so the half-month buttons fit on
//   the first line (mockup 06-cal).
// Does NOT: do the work itself (model/useMonthCal.tsx, model/useCalSwap.tsx) or show in a wide window.
// Owner layer: renderer/pages/people. Why: the same controls as the wide bar of MonthCalView.tsx.
// Covering test: test/imp8-month-halves.test.ts.
import { MoreMenu } from '../../../shared/ui';
import type { CalSwap } from '../model/useCalSwap';
import type { MonthCal } from '../model/useMonthCal';

/** The rows of the menu keep the words, the reasons and the tips of the buttons of the wide bar. */
export function CalMore({ C, sw }: { C: MonthCal; sw: CalSwap }) {
  const off = !!C.xl || !C.base.rows.length;
  const why = C.base.rows.length ? undefined : 'Δεν υπάρχουν στρατιώτες';
  const swap = {
    key: 'swap',
    label: 'Ανταλλαγή υπηρεσιών',
    tick: true,
    checked: sw.on,
    onClick: sw.flip,
    tip: 'Άλλαξε υπηρεσίες ανάμεσα σε δύο στρατιώτες: πάτα μια υπηρεσία, μετά την άλλη',
  };
  const papers = [
    {
      key: 'xl',
      label: C.xl === 'xl' ? 'Δημιουργία…' : 'Αποθήκευση σε Excel',
      onClick: () => C.exportXl(false),
      disabled: off,
      why,
      tip: 'Νέο Excel: ένα φύλλο ανά ουλαμό',
    },
    {
      key: 'print',
      label: C.xl === 'print' ? 'Άνοιγμα…' : 'Εκτύπωση',
      onClick: () => C.exportXl(true),
      disabled: off,
      why,
      tip: 'Άνοιγμα της εκτύπωσης (A4 οριζόντια)',
    },
  ];
  return (
    <MoreMenu
      className="cal__more"
      sections={[...(C.D.guard ? [{ key: 'swap', rows: [swap] }] : []), { key: 'papers', rows: papers }]}
    />
  );
}
