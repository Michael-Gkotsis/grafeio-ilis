// Στελέχη › Υπηρεσίες στελεχών › «Έλεγχος»: the duty totals of the cadre.
//
// Purpose: `CadreCheckView`: the cadre with their duties, and the search and filters.
// Does NOT: count or draw the table (widgets/duty-totals).
// Owner layer: renderer/pages/cadre. Why: the search and filters are those of the other cadre calendars (PE.2).
// Covering test: test/duty-totals-screens.test.ts.
import { useCallback, useMemo } from 'react';
import { cadreTally } from '../../../../core/cadre/dutyTallyPeople';
import { DutyTotals } from '../../../widgets/duty-totals';
import { useStore } from '../../../shared/model';
import { CadreFindBar } from './CadreFindBar';
import { useCadreFind } from '../model/useCadreFind';
import { groupChoices, matchCadre, sexChoices } from '../model/cadreFind';

export function CadreCheckView() {
  const { state } = useStore();
  const F = useCadreFind();
  const { people, cols } = useMemo(() => cadreTally(state), [state]);
  const byId = useMemo(() => new Map((state.cadreList || []).map((c) => [c.id, c])), [state.cadreList]);
  const keep = useCallback(
    (id: string) => {
      const c = byId.get(id);
      return !!c && matchCadre(c, F.applied, state);
    },
    [byId, F.applied, state],
  );
  const find = (
    <CadreFindBar
      find={F.find}
      onQ={(q) => F.set({ q })}
      onRank={(rank) => F.set({ rank })}
      onSex={(sex) => F.set({ sex })}
      grp={F.find.grp}
      groups={groupChoices(state.settings)}
      onGrp={(grp) => F.set({ grp })}
      sexes={sexChoices(state.cadreList)}
      own={{ ownGroups: F.ownGroups, fields: F.fields, onOwn: (own) => F.set({ own }) }}
    />
  );
  return <DutyTotals who="cadre" people={people} cols={cols} keep={keep} find={find} />;
}
