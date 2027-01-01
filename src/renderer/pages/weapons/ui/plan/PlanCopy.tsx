// «Κάτοψη» of the weapons room of an office below: the same drawing and panels, read only.
//
// Purpose: `PlanCopy`, on a day = today and the hour now, as the totals of the higher office.
// Does NOT: tick, draw, print, write or open a card.
// Owner layer: renderer/pages/weapons; a lazy chunk. Why: a higher office opens the plan of each office, and cannot
//   change it.
// Covering test: test/weapon-plan-levels-screen.test.ts.
import { type CSSProperties, type ReactNode, useMemo, useState } from 'react';
import { nowHM } from '../../../../../core/lib/dates';
import { weaponInfo } from '../../../../../core/weapons/weaponInfo';
import { useNav, useStore } from '../../../../shared/model';
import { Select } from '../../../../shared/ui';
import { useArmory, usePlanWeapons } from '../../model/plan/useArmory';
import { useTableHeight } from '../../model/useTableHeight';
import { Legend } from './PlanBar';
import { RackPanel } from './RackPanel';
import { LoosePanel, RoomPanel, type Loose } from './RoomPanel';
import { RoomMap } from './RoomMap';

/** The plan of the copy shown; `switcher` = the «Ανά τύπο | Κάτοψη» buttons of the page. */
export function PlanCopy({ switcher }: { switcher: ReactNode }) {
  const { state, today } = useStore();
  const nav = useNav();
  const [hm] = useState(nowHM);
  const plans = state.weaponPlans!;
  const plan = plans.find((p) => p.id === nav.params.wplan) ?? plans[0]!;
  const info = useMemo(() => weaponInfo(state, today, hm), [state, today, hm]);
  const weapons = usePlanWeapons(state, info, today, hm);
  const armory = useArmory(plans, weapons);
  // no bar under the plan
  const box = useTableHeight(0);
  const [open, setOpen] = useState<{ rack: string; keyboard: boolean } | null>(null);
  const [loose, setLoose] = useState<Loose | null>(null);
  const racks = useMemo(() => armory.racks.filter((r) => r.planId === plan.id), [armory, plan.id]);
  const views = useMemo(() => new Map(racks.map((r) => [r.item.id, r])), [racks]);
  const shown = open ? views.get(open.rack) : undefined;
  const onRack = (id: string | null, keyboard: boolean) => {
    setOpen(id ? { rack: id, keyboard } : null);
    setLoose(null);
  };
  return (
    <>
      <div className="armory__line armory__line--copy">
        {switcher}
        {plans.length > 1 && (
          <Select
            className="ui-select wtools__room"
            aria-label="Χώρος"
            value={plan.id}
            onChange={(e) => {
              onRack(null, false);
              nav.set({ wplan: e.target.value });
            }}
          >
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        )}
        <span className="armory__legend">
          <Legend />
        </span>
      </div>
      <div ref={box.ref} className="armory" style={{ '--armory-h': box.height + 'px' } as CSSProperties}>
        <div className="armory__map">
          <RoomMap plan={plan} rack={open?.rack ?? null} look={{ views }} onRack={onRack} />
        </div>
        <div className="armory__side">
          {shown ? (
            <RackPanel view={shown} focus={open!.keyboard} onBack={() => onRack(null, false)} />
          ) : loose ? (
            <LoosePanel which={loose} weapons={armory[loose]} onBack={() => setLoose(null)} />
          ) : (
            <RoomPanel
              name={plan.name}
              armory={armory}
              racks={racks}
              onRack={(id) => onRack(id, true)}
              onLoose={setLoose}
            />
          )}
        </div>
      </div>
    </>
  );
}
