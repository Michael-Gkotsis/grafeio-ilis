// The drawing of one room of the κάτοψη: a rack is one button.
//
// Purpose: `RoomMap`, for the own page (PlanMode) and for the read-only plan of an office below (PlanCopy).
// Does NOT: keep which rack is open.
// Owner layer: renderer/pages/weapons. Covering test: test/weapon-plan-screen.test.ts.
import type { KeyboardEvent, MouseEvent } from 'react';
import { isRack } from '../../../../../core/armory/pieces';
import type { RackItem, WeaponPlan } from '../../../../../core/model/weaponPlan';
import { PlanView } from '../../../../shared/ui/plan';
import { rackName } from '../../model/plan/words';
import { LOOK } from './look';
import { rackRender } from './rackPic';

interface MapProps {
  plan: WeaponPlan;
  rack: string | null;
  look: Parameters<typeof rackRender>[1];
  onRack: (id: string | null, keyboard: boolean) => void;
}

/** The drawing at the left. */
export function RoomMap({ plan, rack, look, onRack }: MapProps) {
  const render = rackRender(plan, look);
  return (
    <PlanView<RackItem>
      plan={plan}
      scale={0.6}
      fit
      look={LOOK}
      renderItem={render}
      selected={rack}
      label={rackName}
      pressable={(i) => isRack(i.k)}
      onItem={(id, e: MouseEvent | KeyboardEvent) => {
        const item = plan.items.find((i) => i.id === id);
        onRack(item && isRack(item.k) ? id : null, e.type === 'keydown');
      }}
    />
  );
}
