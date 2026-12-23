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
import { fnShown, sidesOf, statusFn } from '../../../shared/lib/functions';
import type { CadreCounts } from '../../../../core/cadre/cadreDay';
import type { TypeKey } from '../../../../shared/domain';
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
  /** The cadre of today, read only when «Στρατιώτες» is closed. */
  cadre?: CadreCounts;
}

/** The tip line that tells why the ΗΚΑΙ numbers differ from these (H1: same names, other people counted). */
export const hkNote = (duty = true): string =>
  'Η ' + HK() + ' μετρά και τα στελέχη' + (duty ? ' και όσους έχουν υπηρεσία' : '');

/** The reasons of the away list, without those of a closed function (the number stays the same). */
function awayWords(st: AppState['settings'], c: Strength): string {
  const away = Object.fromEntries(
    Object.entries(c.away).map(([k, n]) => [k, fnShown(st, statusFn({ type: k as TypeKey }, st.lists)) ? n : 0]),
  ) as Strength['away'];
  return awayText({ ...c, away, awaySvc: fnShown(st, 'guard') ? c.awaySvc : [] });
}

const weaponsBox = ({ settings: st, nav, wOut }: NowBoxesInput): NowBox[] =>
  wOut > 0 && isShown(st, 'weapons', 'moves')
    ? [
        {
          key: 'weapons' as const,
          label: 'Όπλα εκτός',
          n: wOut,
          tip:
            'Όπλα εκτός οπλοβαστού τώρα' +
            (fnShown(st, 'guard') ? ', κινήσεις και ένοπλες υπηρεσίες' : '') +
            ': οι ίδιοι που μετράει ο Οπλισμός. Πάτα για να δεις ποιοι και γιατί',
          open: true,
          go: () => nav.go('weapons', { wtab: 'moves', wmoves: 'open' }),
        },
      ]
    : [];

/** The boxes of the cadre, with the numbers of «Δύναμη › Στελέχη». */
function cadreBoxes({ today, nav }: NowBoxesInput, n: CadreCounts): NowBox[] {
  const box = (key: NowBox['key'], label: string, count: number, svCat: string): NowBox => ({
    key,
    label,
    n: count,
    open: true,
    go: () => nav.go('strength', { strengthDate: today, svWho: 'cadre', ...(svCat ? { svCat } : {}) }),
  });
  return [
    box('dyn', 'Δύναμη', n.total, ''),
    box('present', 'Παρόντες', n.present, 'present'),
    box('kol', 'Κωλυόμενοι', n.kol, 'kol'),
    box('away', 'Απόντες', n.away, 'away'),
  ];
}

/**
 * The boxes in screen order. With «Δύναμη» closed only «Όπλα εκτός» stays (@decision Michael 23/12); with «Στρατιώτες»
 * closed they count the cadre.
 */
export function nowBoxes(a: NowBoxesInput): NowBox[] {
  const { settings: st, today, nav, c, kol, nRec } = a;
  if (!isShown(st, 'strength')) return weaponsBox(a);
  if (sidesOf(st) === 'c') return [...(a.cadre ? cadreBoxes(a, a.cadre) : []), ...weaponsBox(a)];
  const toStrength = (svCat: string) => () => nav.go('strength', { strengthDate: today, svCat });
  // why the ΗΚΑΙ numbers differ: only with the ΗΚΑΙ open and both sides
  const note = sidesOf(st) === 'all' && isShown(st, 'hkai') ? hkNote(fnShown(st, 'guard')) : '';
  const tail = note && '. ' + note;
  return [
    {
      key: 'dyn',
      label: 'Δύναμη',
      n: c.total,
      tip: 'Στρατιώτες σε δύναμη' + (note && tail + ', με τις 08:00'),
      open: isShown(st, 'people'),
      go: () => nav.go('people', { filter: 'all' }),
    },
    {
      key: 'present',
      label: 'Παρόντες',
      n: c.present - kol.minus.length,
      tip:
        'Χωρίς τους απόντες και τους κωλυόμενους που αφαιρούνται (' +
        kol.minus.length +
        '), όπως η Δύναμη' +
        (tail || '.'),
      open: true,
      go: toStrength('present'),
    },
    {
      key: 'kol',
      label: 'Κωλυόμενοι',
      n: kol.man.length,
      tip: kol.minus.length + ' αφαιρούνται από τους παρόντες' + (tail || '.'),
      open: true,
      go: toStrength(kol.minus.length ? 'kol' : 'present'),
    },
    {
      key: 'away',
      label: 'Απόντες',
      n: c.absent,
      tip:
        (awayWords(st, c) || 'Κανείς') +
        '. Κάθε άτομο μία φορά' +
        (isShown(st, 'records', 'med') ? '. Ιατρικά σε ισχύ: ' + nRec : '') +
        (tail || '.'),
      open: true,
      go: toStrength('away'),
    },
    ...weaponsBox(a),
  ];
}
