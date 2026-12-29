// The view «Στελέχη» of «Δύναμη»: four counters with the check, the groups by ΗΚΑΙ row, the reasons, the duties of today
// and the chart of the last 30 days.
// Purpose: `CadreView` (route param `svWho` = `cadre`).
// Does NOT: hold the filter state (useStrength.ts passes it), write anything, or count by its own rule (model/cadreStrength.ts).
// Owner layer: renderer/pages/strength. Why: @decision Michael 15/12 (PA.3, B10). Counters and the check always show the
//   whole cadre; the table and the lists follow the search, the pressed counter and «Άνδρες / Γυναίκες».
//   The chart is loaded and made after the first paint.
// Covering test: test/screens-strength-who.test.ts.
import { lazy, Suspense } from 'react';
import { Card } from '../../../shared/ui';
import { useScope, useStore } from '../../../shared/model';
import { HK } from '../../../../shared/unit';
import type { ISODate } from '../../../../shared/dates';
import { strengthShows } from '../model/plain';
import {
  countOf,
  dutyChips,
  groupRows,
  hkTimeOf,
  reasonsOf,
  sexCounts,
  unnamedOf,
  type CadreFind,
} from '../model/cadreStrength';
import { useCadreStrength } from '../model/useCadreStrength';
import type { SvCat } from '../../../../shared/strengthView';
import { CadreKpis } from './CadreKpis';
import { CadreSide } from './CadreSide';
import { CadreTable } from './CadreTable';

// The chart kit is not in the first file of the app: it comes with this import the first time the view opens.
const CadreTrend = lazy(() => import('./CadreTrend'));

/** Props of `CadreView`. */
export interface CadreViewProps {
  date: ISODate;
  find: CadreFind;
  onPick: (c: SvCat | '') => void;
}

/** The cadre strength of `date`. With no list of names the unit keeps only numbers, and the view says so. */
export function CadreView({ date, find, onPick }: CadreViewProps) {
  const { state } = useStore();
  const total = !!useScope().all;
  const { day, shown, series, hkai } = useCadreStrength(state, date, find, true);
  if (!day.named && total)
    return (
      <p className="note strength__nolist">
        Κανένα γραφείο δεν έχει λίστα στελεχών με ονόματα ({day.fixedTotal} στελέχη).
      </p>
    );
  if (!day.named)
    return (
      <p className="note strength__nolist">
        {strengthShows(state.settings).hkai ? (
          <>
            Τα στελέχη δεν έχουν λίστα με ονόματα: η {HK()} γράφει τους αριθμούς από τις Ρυθμίσεις ({day.fixedTotal}{' '}
            στελέχη).
          </>
        ) : (
          'Τα στελέχη δεν έχουν λίστα με ονόματα (' + day.fixedTotal + ' στελέχη στις Ρυθμίσεις).'
        )}{' '}
        Βάλε τα ονόματα στη σελίδα «Στελέχη» για να δεις εδώ ποιοι είναι παρόντες και ποιοι απόντες.
      </p>
    );
  const all = countOf(day.members, unnamedOf(day));
  const filtering = shown !== day.members;
  // cadre with no name are present: a search or a sex cannot find them
  const unnamed = !find.q.trim() && !find.sex && (!find.cat || find.cat === 'present') ? day.unnamed : undefined;
  const mine = countOf(shown, unnamedOf({ unnamed }));
  return (
    <div className="strength__cadre">
      <CadreKpis n={all} cat={find.cat} onPick={onPick} first="Δύναμη στελεχών" check={{ hkai }} />
      {filtering && (
        <p className="note">
          Το φίλτρο δείχνει {mine.total} από {all.total} στελέχη.
        </p>
      )}
      <div className="strength__two">
        <CadreTable rows={groupRows(shown, state, unnamed)} sum={mine} sex={sexCounts(shown)} />
        <CadreSide away={reasonsOf(shown, 'away')} kol={reasonsOf(shown, 'kol')} duty={dutyChips(shown)} />
      </div>
      <Card>
        {series ? (
          <Suspense fallback={null}>
            <CadreTrend series={series} time={hkTimeOf(state)} />
          </Suspense>
        ) : (
          <p className="empty">Φορτώνει…</p>
        )}
      </Card>
    </div>
  );
}
