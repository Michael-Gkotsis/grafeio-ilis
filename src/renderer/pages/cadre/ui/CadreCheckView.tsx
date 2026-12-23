// Στελέχη › Υπηρεσίες στελεχών › «Έλεγχος» (prototype).
import { useCallback, useMemo } from 'react';
import { cadrePeople } from '../../../../core/cadre/dutyTally';
import { DutyTotals } from '../../../widgets/duty-totals';
import { useStore } from '../../../shared/model';
import { CadreFindBar } from './CadreFindBar';
import { useCadreFind } from '../model/useCadreFind';
import { groupChoices, matchCadre, sexChoices } from '../model/cadreFind';

export function CadreCheckView() {
  const { state } = useStore();
  const F = useCadreFind();
  const x = useMemo(() => cadrePeople(state), [state]);
  const byId = useMemo(() => new Map((state.cadreList || []).map((c) => [c.id, c])), [state.cadreList]);
  const keep = useCallback((id: string) => matchCadre(byId.get(id)!, F.applied, state), [byId, F.applied, state]);
  return (
    <DutyTotals {...x} keep={keep} word="στελέχη" find={
      <CadreFindBar find={F.find} onQ={(q) => F.set({ q })} onRank={(rank) => F.set({ rank })} onSex={(sex) => F.set({ sex })}
        grp={F.find.grp} groups={groupChoices(state.settings)} onGrp={(grp) => F.set({ grp })} sexes={sexChoices(state.cadreList)} />
    } />
  );
}
