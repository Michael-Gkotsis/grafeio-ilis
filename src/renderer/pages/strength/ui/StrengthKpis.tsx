// The KPI strip of «Δύναμη»: four counters you can press and the «Έλεγχος» cell with the sum.
// Purpose: `StrengthKpis`, Δύναμη, Παρόντες, Κωλυόμενοι, Απόντες, then «Έλεγχος», drawn by shared/ui `KpiStrip`.
// Does NOT: hold state (the screen passes `cat` and `onPick`) or decide the filter (model/useStrength.ts `pick`).
// Owner layer: renderer/pages/strength. Why: U12 gathered the four old `.kpi` buttons and the `.svline` sum into one
//   strip; U13 moved its markup and look to the shared primitive, so this file only holds the words and numbers.
// Covering test: test/screens-main.test.ts, test/strength-page-view.test.ts.
import { KpiStrip } from '../../../shared/ui';
import { HK } from '../../../../shared/unit';
import { useStore } from '../../../shared/model';
import { sideShown } from '../../../shared/lib/functions';
import { joinWords } from '../../../shared/lib/joinWords';
import { strengthShows } from '../model/plain';
import type { SvCat } from '../../../../shared/strengthView';
import type { StrengthDay } from '../model/view';
import { isBalanced } from '../model/view';

/** Props of `StrengthKpis`. */
export interface StrengthKpisProps {
  v: StrengthDay;
  /** The pressed counter, `''` = none (all). */
  cat: SvCat | '';
  onPick: (c: SvCat | '') => void;
  /** No «Έλεγχος» cell: a column of the view «Όλοι» (PA.3). */
  plain?: boolean;
  /** PD.2b: a second line under each counter («96 οργανική · 64 ΕΣΣΟ»), by the key of the counter; none = as always. */
  subs?: Record<string, string>;
}

/** The four counters (buttons with `aria-pressed`, same tooltips as always) and the sum check. */
export function StrengthKpis({ v, cat, onPick, plain, subs }: StrengthKpisProps) {
  const cell = (c: SvCat | '', label: string, value: number, tip: string, tint: 'dyn' | 'ok' | 'warn' | 'bad') => ({
    key: c || 'all',
    label,
    value,
    tip,
    tint,
    sub: subs?.[c],
    pressed: cat === c,
    onPick: () => onPick(c),
  });
  const st = useStore().state.settings;
  const { hkai, guard, outs, med, pun, leave } = strengthShows(st);
  const withCadre = hkai && sideShown(st, 'c') ? ' Η ' + HK() + ' μετρά και τα στελέχη.' : '';
  const stay = joinWords([guard && 'δική μας υπηρεσία', med && 'ΕΥ', pun && 'ποινή', med && 'ιατρικό'], 'ή');
  const gone = joinWords([leave && 'άδειες', med && 'νοσοκομείο', outs && 'έξοδος', outs && 'ΔΝ'], 'και');
  return (
    <KpiStrip
      cells={[
        cell('', 'Δύναμη', v.total, 'Στρατιώτες σε δύναμη.' + withCadre + ' Πάτα για να δεις όλους', 'dyn'),
        cell(
          'present',
          'Παρόντες',
          v.present,
          'Παρόντες που δεν είναι κωλυόμενοι' + (stay && '. Μέσα και όσοι έχουν ' + stay),
          'ok',
        ),
        cell(
          'kol',
          'Κωλυόμενοι',
          v.kol,
          'Δηλωμένοι κωλυόμενοι' +
            (guard ? ' (π.χ. υπηρεσία ΣΤΕΠ)' : '') +
            ' και εισαγωγές ΣΤΕΠ, που αφαιρούνται από τους παρόντες',
          'warn',
        ),
        cell(
          'away',
          'Απόντες',
          v.absent,
          gone ? gone[0].toUpperCase() + gone.slice(1) + '· κάθε άτομο μία φορά' : 'Κάθε άτομο μία φορά',
          'bad',
        ),
      ]}
      check={
        plain
          ? undefined
          : {
              label: 'Έλεγχος',
              children: (
                <>
                  <b>{v.present}</b> + <b>{v.kol}</b> + <b>{v.absent}</b> = <b>{v.total}</b>{' '}
                  {isBalanced(v) ? (
                    <span className="ui-kpis__ok" role="img" aria-label="βγαίνει">
                      ✓
                    </span>
                  ) : (
                    <span className="ui-kpis__bad" role="img" aria-label="δεν βγαίνει">
                      ≠
                    </span>
                  )}
                </>
              ),
            }
      }
    />
  );
}
