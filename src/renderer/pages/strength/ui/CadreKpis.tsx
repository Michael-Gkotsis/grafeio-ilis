// The four counters of the cadre, and the check «✓ a + b + c = n · ΗΚΑΙ ✓».
// Purpose: `CadreKpis`, drawn by shared/ui `KpiStrip`; used by the view «Στελέχη» (with the check) and by each column of
//   «Όλοι» (counters only).
// Does NOT: count (model/cadreStrength.ts `countOf`) or hold the pressed counter (the screen passes `cat`).
// Owner layer: renderer/pages/strength. Why: @decision Michael 15/12 (PA.3, B10): the counters are the numbers of the
//   cadre lines of the ΗΚΑΙ; the mark «ΗΚΑΙ ✓» comes after the first paint (`useCadreStrength`).
// Covering test: test/screens-strength-who.test.ts.
import { KpiStrip } from '../../../shared/ui';
import { HK } from '../../../../shared/unit';
import { useStore } from '../../../shared/model';
import { strengthShows } from '../model/plain';
import type { SvCat } from '../../../../shared/strengthView';
import type { CadreCounts } from '../model/cadreStrength';
import type { HkaiVerdict } from '../model/useCadreStrength';

/** Props of `CadreKpis`. */
export interface CadreKpisProps {
  n: CadreCounts;
  cat: SvCat | '';
  onPick: (c: SvCat | '') => void;
  /** Words of the first counter: «Δύναμη στελεχών» in the cadre view, «Δύναμη» in a column of «Όλοι». */
  first: string;
  /** Shows the check cell; `hkai` is its verdict (null = not made yet). */
  check?: { hkai: HkaiVerdict | null };
}

/** Four pressable counters, and the check cell when asked. */
export function CadreKpis({ n, cat, onPick, first, check }: CadreKpisProps) {
  const cell = (c: SvCat | '', label: string, value: number, tint: 'dyn' | 'ok' | 'warn' | 'bad', tip: string) => ({
    key: c || 'all',
    label,
    value,
    tint,
    tip,
    pressed: cat === c,
    onPick: () => onPick(c),
  });
  const st = useStore().state.settings;
  const { hkai, guard, med, leave, kin } = strengthShows(st);
  const likeHk = hkai ? ', όπως τα μετρά η ' + HK() : '';
  const gone = [leave && 'άδεια', med && 'νοσοκομείο', kin && 'απόσπαση'].filter(Boolean).join(', ');
  const goneTip = gone ? 'Στελέχη σε ' + gone + (hkai ? ' και τα άλλα της ' + HK() : '') : 'Στελέχη που λείπουν';
  const ey = n.ey ? ' · ' + n.ey + ' με ΕΥ' : '';
  return (
    <KpiStrip
      cells={[
        cell('', first, n.total, 'dyn', 'Τα στελέχη σε δύναμη' + likeHk + '. Πάτα για να δεις όλους'),
        cell('present', 'Παρόντες' + ey, n.present, 'ok', 'Στελέχη χωρίς κατάσταση, και όσοι είναι ΕΥ'),
        cell(
          'kol',
          'Κωλυόμενοι',
          n.kol,
          'warn',
          guard && hkai ? 'Στελέχη με υπηρεσία ή άλλη στήλη κωλυομένων της ' + HK() : 'Στελέχη κωλυόμενοι',
        ),
        cell('away', 'Απόντες', n.away, 'bad', goneTip),
      ]}
      check={
        check && {
          label: 'Έλεγχος',
          children: (
            <>
              <b>{n.present}</b> + <b>{n.kol}</b> + <b>{n.away}</b> = <b>{n.total}</b>{' '}
              {n.present + n.kol + n.away === n.total ? (
                <span className="ui-kpis__ok" role="img" aria-label="βγαίνει">
                  ✓
                </span>
              ) : (
                <span className="ui-kpis__bad" role="img" aria-label="δεν βγαίνει">
                  ≠
                </span>
              )}
              {check.hkai && hkai && (
                <>
                  {' '}
                  · {HK()}{' '}
                  {check.hkai.same ? (
                    <span className="ui-kpis__ok" role="img" aria-label="ίδια με την ΗΚΑΙ">
                      ✓
                    </span>
                  ) : (
                    <span className="ui-kpis__bad" role="img" aria-label="διαφέρει από την ΗΚΑΙ">
                      ≠
                    </span>
                  )}
                </>
              )}
            </>
          ),
        }
      }
    />
  );
}
