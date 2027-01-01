// Where a press on a weapon of the κάτοψη leads: the card of the man, or the register.
//
// Purpose: `useOpenWeapon`.
// Does NOT: draw.
// Owner layer: renderer/pages/weapons. Covering test: test/weapon-plan-screen.test.ts.
import type { PlanWeapon } from '../../../../../core/armory/places';
import { useNav } from '../../../../shared/model';

/** The card of the soldier or the στέλεχος; for a weapon of nobody, the register at its number. */
export function useOpenWeapon() {
  const nav = useNav();
  return (w: PlanWeapon) => {
    const h = w.holder;
    if (h?.cid) nav.openCadre(h.cid);
    else if (h?.pid !== undefined) nav.openPerson(h.pid);
    else nav.set({ wtab: 'mitroo', aq: w.weapon });
  };
}
