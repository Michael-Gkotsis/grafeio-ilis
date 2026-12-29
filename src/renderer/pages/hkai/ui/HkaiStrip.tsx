// The KPI strip of the «ΗΚΑΙ» page with the «Έλεγχος» cell and the line that says how the strength is counted.
// Purpose: `hkaiStrip`, a plain function the screen calls: Δύναμη, Κωλυόμενοι, Απόντες, Διαθέσιμοι, then the check
//   `Δύναμη − Απόντες = Διαθέσιμοι` (the formula of the form), drawn by shared/ui `KpiStrip`.
// Does NOT: hold state (the screen passes `useHkai()` in), count anything (`hkaiCounts` does) or open names (no cell
//   is a button here: the names are in the «Από πού βγαίνει κάθε αριθμός» card).
// Owner layer: renderer/pages/hkai. Why: U13 replaced the four old tiles with the strip «Δύναμη» uses; the screen
//   puts it across the full width above the two columns (the «Σύνοψη» tab on a phone).
// Covering test: test/screens-main.test.ts, test/hkai-view.test.ts.
import { KpiStrip } from '../../../shared/ui';
import { WITH_CADRE } from '../../../../core/analytics/withCadre';
import { HK } from '../../../../shared/unit';
import type { useHkai } from '../model/useHkai';
import { hkaiBalanced } from '../model/view';

/** The strip and, muted under it, the sum of the strength; `s` is the result of `useHkai()`. */
export function hkaiStrip(s: ReturnType<typeof useHkai>) {
  const { state, h } = s;
  // a total: each office counts at its own hour
  const hours = state.joined ? [...new Set(state.joined.parts.map((p) => p.hkTime))] : [];
  const hkTime = hours[0] || state.rules?.hkTime || '08:00';
  const own = hours.length > 1;
  return (
    <div className="hkai__strip">
      <KpiStrip
        cells={[
          {
            key: 'total',
            label: 'Δύναμη' + WITH_CADRE,
            value: h.total,
            tip:
              'Η δύναμη της ' +
              HK() +
              ': στρατιώτες και στελέχη, με τον κανόνα ' +
              (own ? 'της ώρας κάθε γραφείου' : 'των ' + hkTime) +
              '. Το Σήμερα και η Δύναμη μετρούν μόνο στρατιώτες, τώρα.',
          },
          { key: 'kol', label: 'Κωλυόμενοι' + WITH_CADRE, value: h.kol },
          { key: 'apo', label: 'Απόντες' + WITH_CADRE, value: h.apo },
          { key: 'avail', label: 'Διαθέσιμοι' + WITH_CADRE, value: h.avail, tone: 'ok' },
        ]}
        check={{
          label: 'Έλεγχος',
          children: (
            <>
              <b>{h.total}</b> − <b>{h.apo}</b> = <b>{h.avail}</b>{' '}
              {hkaiBalanced(h) ? (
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
        }}
      />
      <p className="hkai__formula">
        Δύναμη = <b>{h.soldiers}</b> στρατιώτες + <b>{h.cadreN}</b> στελέχη ·{' '}
        {own ? 'κάθε γραφείο μετρά με τη δική του ώρα' : 'μετρά με τις ' + hkTime} (όποιος γυρίσει ως τότε είναι παρών).
      </p>
    </div>
  );
}
