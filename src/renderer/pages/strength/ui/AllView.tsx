// The view «Όλοι» of «Δύναμη»: soldiers and cadre side by side, and the line that adds them and checks the ΗΚΑΙ.
// Purpose: `AllView` (route param `svWho` = `all`).
// Does NOT: hold the filter state (useStrength.ts passes it), write anything or count by its own rule.
// Owner layer: renderer/pages/strength. Why: @decision Michael 15/12 (PA.3, B11). The soldiers' numbers are the ones of
//   the soldiers' view (`strengthView`); the cadre numbers are the ones of the ΗΚΑΙ. The check against the full ΗΚΑΙ count is
//   made after the first paint.
// Covering test: test/screens-strength-who.test.ts.
import { useStore, useNav } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { HK } from '../../../../shared/unit';
import type { ISODate } from '../../../../shared/dates';
import type { SvCat } from '../../../../shared/strengthView';
import { allLine, cadreGroups, soldierGroups, type NameRow } from '../model/allView';
import { strengthShows } from '../model/plain';
import { isShown } from '../../../shared/lib/shown';
import { countOf, unnamedOf, type CadreFind } from '../model/cadreStrength';
import { useCadreStrength } from '../model/useCadreStrength';
import type { ShownCat, StrengthDay } from '../model/view';
import { AllColumn } from './AllColumn';
import { CadreKpis } from './CadreKpis';
import { StrengthKpis } from './StrengthKpis';

/** Props of `AllView`. */
export interface AllViewProps {
  date: ISODate;
  v: StrengthDay;
  /** The soldiers' cards after the search and platoon filter, already cut to the pressed counter. */
  vis: ShownCat[];
  find: CadreFind;
  onPick: (c: SvCat | '') => void;
  ids: () => number[];
  filtering: boolean;
  /** PD.2b: the second lines of the soldiers' counters (a unit with guests, «Όλοι»). */
  subs?: Record<string, string>;
}

/** Soldiers at the left, cadre at the right. */
export function AllView({ date, v, vis, find, onPick, ids, filtering, subs }: AllViewProps) {
  const { state } = useStore();
  const nav = useNav();
  const { day, shown, hkai } = useCadreStrength(state, date, find, false);
  const sold = soldierGroups(vis, find.cat);
  const cad = cadreGroups(shown, find.cat);
  const nCad = countOf(day.members, unnamedOf(day));
  const line = allLine(
    { total: v.total, present: v.present, kol: v.kol, absent: v.absent },
    day.named ? nCad : { total: day.fixedTotal, present: day.fixedTotal, kol: 0, away: 0, ey: 0 },
    hkai?.total ?? null,
    strengthShows(state.settings).hkai,
  );
  const none = filtering || find.cat ? 'Κανείς με αυτά τα φίλτρα.' : 'Κανείς.';
  const open = (r: NameRow) => (r.p ? nav.openPerson(r.p.id, ids()) : r.c && nav.openCadre(r.c.id));
  return (
    <>
      <div className="strength__two strength__two--even">
        <AllColumn
          title={'Στρατιώτες · ' + v.total}
          kpis={<StrengthKpis v={v} cat={find.cat} onPick={onPick} plain subs={subs} />}
          groups={sold}
          empty={none}
          onOpen={open}
        />
        <AllColumn
          title={'Στελέχη · ' + (day.named ? nCad.total : day.fixedTotal)}
          kpis={<CadreKpis n={nCad} cat={find.cat} onPick={onPick} first="Δύναμη" />}
          groups={cad}
          empty={day.named ? none : 'Δεν υπάρχει λίστα με ονόματα στελεχών.'}
          onOpen={open}
        />
      </div>
      <p className={'note strength__sumline' + (line.ok === false ? ' is-bad' : '')}>
        <span>{line.text}</span>
        {isShown(state.settings, 'hkai') && (
          <Button variant="ghost" size="sm" onClick={() => nav.go('hkai', { hkaiDate: date })}>
            Άνοιξε την {HK()} ›
          </Button>
        )}
      </p>
    </>
  );
}
