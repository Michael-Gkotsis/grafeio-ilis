// «Κάτοψη» of «Όπλα ανά άτομο»: the drawing of the weapons room in place of the table.
//
// Purpose: `PlanMode`: the counts, the plan at the left and the panel at the right; the empty page when no room is drawn.
// Does NOT: draw the room itself (DrawView.tsx) or keep the ticked (the screen's `sel`, as the list does).
// Owner layer: renderer/pages/weapons; a lazy chunk, so the list page does not grow.
// Covering test: test/weapon-plan-screen.test.ts.
import { useMemo, useState } from 'react';
import type { PlanWeapon } from '../../../../../core/armory/places';
import type { WeaponPlan } from '../../../../../core/model/weaponPlan';
import { useStore } from '../../../../shared/model';
import { Button } from '../../../../shared/ui';
import { markOf } from '../../model/plan/marks';
import { putCommand } from '../../model/plan/put';
import { useArmory, usePlanWeapons } from '../../model/plan/useArmory';
import { usePlanPick } from '../../model/plan/usePlanPick';
import { useTableHeight } from '../../model/useTableHeight';
import type { WeaponsApi } from '../../model/useWeapons';
import { PlanBar } from './PlanBar';
import { RackPanel } from './RackPanel';
import { LoosePanel, RoomPanel, type Loose } from './RoomPanel';
import { RoomMap } from './RoomMap';

const NO_PLANS: WeaponPlan[] = [];

// The page with no drawing yet.
function Empty({ s }: { s: WeaponsApi }) {
  const racks = s.state.people.some((p) => p.rack) || (s.state.cadreList ?? []).some((c) => c.rack);
  return (
    <div className="empty">
      <p>Δεν έχει σχεδιαστεί η οπλαποθήκη.</p>
      <span className="armory__start">
        <Button onClick={() => s.nav.set({ wpdraw: 'new' })}>Σχεδίασε την οπλαποθήκη…</Button>
        {racks && (
          <Button variant="outline" onClick={() => s.nav.set({ wpdraw: 'start' })}>
            Φτιάξε την από τους οπλοβαστούς που έχω
          </Button>
        )}
      </span>
    </div>
  );
}

/** The κάτοψη of the room shown. */
export function PlanMode({ s }: { s: WeaponsApi }) {
  const { today } = useStore();
  const plans = s.state.weaponPlans ?? NO_PLANS;
  const plan = plans.find((p) => p.id === s.nav.params.wplan) ?? plans[0];
  const weapons = usePlanWeapons(s.state, s.info, s.date, s.hm);
  const armory = useArmory(plans, weapons);
  const pick = usePlanPick(s);
  const box = useTableHeight();
  const [open, setOpen] = useState<{ rack: string; keyboard: boolean } | null>(null);
  const [loose, setLoose] = useState<Loose | null>(null);
  const [free, setFree] = useState(false);
  const racks = useMemo(() => armory.racks.filter((r) => r.planId === plan?.id), [armory, plan?.id]);
  const byId = useMemo(() => new Map(racks.map((r) => [r.item.id, r])), [racks]);
  const rowIds = useMemo(() => new Set(s.rows.map((p) => p.id)), [s.rows]);
  const mark = markOf({ filter: s.filter, reason: s.reasonF, query: s.dq, rows: rowIds, free });
  if (!plan) return <Empty s={s} />;
  const shown = open ? byId.get(open.rack) : undefined;
  const out = weapons.filter((w) => w.out).length;
  const onRack = (id: string | null, keyboard: boolean) => {
    setOpen(id ? { rack: id, keyboard } : null);
    setLoose(null);
    pick.setNote(null);
  };
  const put = (w: PlanWeapon, rack: string, wpos: string) => {
    pick.setNote(null);
    const cmd = putCommand(s.state, w, { rack, wpos }, today);
    if (cmd) void s.run(cmd);
  };
  return (
    <>
      <PlanBar
        s={s}
        counts={{ all: armory.all, out, free: racks.reduce((n, r) => n + r.free, 0), noPlace: armory.noPlace.length }}
        free={free}
        onFree={setFree}
        onNoPlace={() => {
          onRack(null, false);
          setLoose('noPlace');
        }}
      />
      <div ref={box.ref} className="armory" style={{ '--armory-h': box.height + 'px' } as React.CSSProperties}>
        <div className="armory__map">
          <RoomMap
            plan={plan}
            rack={open?.rack ?? null}
            look={{ views: byId, picked: pick.picked, mark }}
            onRack={onRack}
          />
        </div>
        <div className="armory__side">
          {shown ? (
            <RackPanel
              view={shown}
              pick={pick}
              mark={mark}
              focus={open!.keyboard}
              onBack={() => onRack(null, false)}
              free={{ noPlace: armory.noPlace, onPut: put }}
            />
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
