// The drawing mode of the weapons room: a whole page with the drawing tool.
//
// Purpose: `DrawView` = the header buttons, `PlanEditor` with the racks, and the windows.
// Does NOT: hold the draft (model/plan/useDraw.ts) or know how a piece moves (shared/ui/plan).
// Owner layer: renderer/pages/weapons; a lazy chunk. Covering test: test/weapon-plan-screen.test.ts.
import { useMemo, useState } from 'react';
import { armoryOf, type RackView } from '../../../../../core/armory/places';
import { isRack, placeCount, WEAPON_PIECES } from '../../../../../core/armory/pieces';
import type { RackItem } from '../../../../../core/model/weaponPlan';
import { Button, MoreMenu, PageHeader } from '../../../../shared/ui';
import { PlanEditor } from '../../../../shared/ui/plan';
import { useDraw, type Draw } from '../../model/plan/useDraw';
import { rackName } from '../../model/plan/words';
import type { WeaponsApi } from '../../model/useWeapons';
import { DrawAsks, type Ask } from './DrawAsks';
import { Counts, LeadFields } from './DrawSide';
import { LOOK } from './look';
import { rackRender } from './rackPic';

const label = (item: RackItem): string =>
  isRack(item.k) ? rackName(item) : item.label || (WEAPON_PIECES.find((d) => d.k === item.k)?.name ?? item.k);

function Head({ d, onAsk }: { d: Draw; onAsk: (ask: Ask) => void }) {
  const more = [
    { key: 'name', label: 'Μετονομασία…', onClick: () => onAsk('name') },
    ...(d.isStored ? [{ key: 'delete', label: 'Σβήσε τον χώρο…', danger: true, onClick: () => onAsk('delete') }] : []),
  ];
  return (
    <PageHeader title={`Σχεδίαση: ${d.plan.name}`}>
      <Button size="sm" variant="outline" disabled={!d.canUndo} why="Δεν υπάρχει αλλαγή" onClick={d.undo}>
        Αναίρεση
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={!d.isStored}
        why="Αποθήκευσε πρώτα αυτόν τον χώρο"
        onClick={d.newRoom}
      >
        Νέος χώρος…
      </Button>
      <MoreMenu small label="⋯" name="Περισσότερα" sections={[{ key: 'draw', rows: more }]} />
      <span className="armory__end">
        <Button size="sm" variant="outline" onClick={d.cancel}>
          Άκυρο
        </Button>
        <Button
          size="sm"
          disabled={d.idle}
          why="Δεν υπάρχει αλλαγή"
          onClick={() => (d.losing() ? onAsk('lose') : void d.saveAndClose())}
        >
          Αποθήκευση
        </Button>
      </span>
    </PageHeader>
  );
}

/** The drawing mode of one room. */
export function DrawView({ s, what }: { s: WeaponsApi; what: string }) {
  const d = useDraw(s, what);
  const [ask, setAsk] = useState<Ask | null>(null);
  const views = useMemo(
    () => new Map<string, RackView>(armoryOf([d.plan], d.weapons).racks.map((r) => [r.item.id, r])),
    [d.plan, d.weapons],
  );
  const render = useMemo(() => rackRender(d.plan, { views, plain: true }), [views]);
  const places = d.plan.items.reduce((n, i) => n + placeCount(i), 0);
  return (
    <div className="armory-draw">
      <Head d={d} onAsk={setAsk} />
      <PlanEditor<RackItem>
        plan={d.plan}
        onChange={d.change}
        onUndo={d.undo}
        pieces={WEAPON_PIECES}
        make={d.make}
        selected={d.selected}
        onSelect={d.setSelected}
        look={LOOK}
        renderItem={render}
        label={label}
        lead={(item) => (isRack(item.k) ? <LeadFields item={item} plan={d.plan} onChange={d.change} /> : null)}
        panel={(item) => {
          const view = views.get(item.id);
          return view ? <Counts view={view} /> : null;
        }}
        empty={<p className="armory__note">Διάλεξε ένα κομμάτι.</p>}
        summary={places === 1 ? '1 θέση' : `${places} θέσεις`}
      />
      <DrawAsks d={d} ask={ask} onClose={() => setAsk(null)} />
    </div>
  );
}
