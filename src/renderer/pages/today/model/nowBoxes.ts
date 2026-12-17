// The boxes of «Ο Λόχος τώρα»: their numbers, tips and the list a press opens.
// Purpose: `nowBoxes` gives Δύναμη, Παρόντες, Κωλυόμενοι, Απόντες (and «Όπλα εκτός» when a weapon is out) for the screen.
// Does NOT: draw them (ui/LochosNow.tsx) or count (`strengthOf`, `kolView` ran in useToday.ts).
// Owner layer: renderer/pages/today. Why: the screen was over its size limit; M-03 changed the boxes (Κωλυόμενοι in place of Εξοδούχοι).
// Covering test: test/pr29-today-jobs.test.ts.
import type { AppState } from '../../../../shared/domain';
import type { ISODate } from '../../../../shared/dates';
import { awayText, type Strength } from '../../../../shared/rules';
import { HK } from '../../../../shared/unit';
import { isShown } from '../../../shared/lib/shown';
import type { Nav } from '../../../shared/model';
import type { NowBox } from '../ui/LochosNow';

/** What {@link nowBoxes} reads (the pieces `useToday` computed). */
export interface NowBoxesInput {
  settings: AppState['settings'];
  today: ISODate;
  nav: Nav;
  /** `strengthOf`: `total`, `present`, `absent` and the away text parts. */
  c: Strength;
  /** `kolView`: the prevented people today and how many leave the present count. */
  kol: { man: unknown[]; minus: unknown[] };
  /** Weapons out now. */
  wOut: number;
  /** Records in force today (the tip of Απόντες). */
  nRec: number;
}

/** The tip line that tells why the ΗΚΑΙ numbers differ from these (H1: same names, other people counted). */
export const hkNote = (): string => 'Η ' + HK() + ' μετρά και τα στελέχη και όσους έχουν υπηρεσία';

/** The boxes in screen order. A box of a hidden screen keeps its number and has no click (main #421). */
export function nowBoxes(a: NowBoxesInput): NowBox[] {
  const { settings: st, today, nav, c, kol, wOut, nRec } = a;
  const strength = isShown(st, 'strength');
  const toStrength = (svCat: string) => () => nav.go('strength', { strengthDate: today, svCat });
  return [
    {
      key: 'dyn',
      label: 'Δύναμη',
      n: c.total,
      tip: 'Στρατιώτες σε δύναμη. ' + hkNote() + ', με τις 08:00',
      open: true,
      go: () => nav.go('people', { filter: 'all' }),
    },
    {
      key: 'present',
      label: 'Παρόντες',
      n: c.present - kol.minus.length,
      tip: 'Χωρίς τους απόντες και τους κωλυόμενους που αφαιρούνται (' + kol.minus.length + '), όπως η Δύναμη. ' + hkNote(),
      open: strength,
      go: toStrength('present'),
    },
    {
      key: 'kol',
      label: 'Κωλυόμενοι',
      n: kol.man.length,
      tip: kol.minus.length + ' αφαιρούνται από τους παρόντες. ' + hkNote(),
      open: strength,
      go: toStrength(kol.minus.length ? 'kol' : 'present'),
    },
    {
      key: 'away',
      label: 'Απόντες',
      n: c.absent,
      tip: (awayText(c) || 'Κανείς') + '. Κάθε άτομο μία φορά. Ιατρικά σε ισχύ: ' + nRec + '. ' + hkNote(),
      open: strength,
      go: toStrength('away'),
    },
    ...(wOut > 0 && isShown(st, 'weapons', 'moves')
      ? [
          {
            key: 'weapons' as const,
            label: 'Όπλα εκτός',
            n: wOut,
            tip: 'Όπλα εκτός οπλοβαστού τώρα, κινήσεις και ένοπλες υπηρεσίες: οι ίδιοι που μετράει ο Οπλισμός. Πάτα για να δεις ποιοι και γιατί',
            open: true,
            go: () => nav.go('weapons', { wtab: 'moves', wmoves: 'open' }),
          },
        ]
      : []),
  ];
}
