// The part of the drawing tool's right column that is about a rack: its letter and places, and its weapons.
//
// Purpose: `LeadFields` (Γράμμα, Θέσεις ανά πλευρά, Πρώτος αριθμός) and `Counts`.
// Does NOT: check the limits of a save (the command) or change a weapon.
// Owner layer: renderer/pages/weapons. Covering test: test/weapon-plan-screen.test.ts.
import type { RackView } from '../../../../../core/armory/places';
import { WEAPON_LIMITS } from '../../../../../core/armory/readPlans';
import type { RackItem, WeaponPlan } from '../../../../../core/model/weaponPlan';
import { upper } from '../../../../../core/lib/text';
import { PanelField } from '../../../../shared/ui/plan';

const whole = (text: string, max: number): number | null => {
  const n = Number(text);
  return Number.isInteger(n) && n >= 1 && n <= max ? n : null;
};

/** The letter and the numbers of one rack. */
export function LeadFields(p: { item: RackItem; plan: WeaponPlan; onChange: (plan: WeaponPlan) => void }) {
  const set = (patch: Partial<RackItem>) =>
    p.onChange({ ...p.plan, items: p.plan.items.map((i) => (i.id === p.item.id ? { ...i, ...patch } : i)) });
  const number = (key: 'per' | 'from', max: number) => (text: string) => {
    const n = whole(text, max);
    if (n === null) return false;
    set({ [key]: n });
    return true;
  };
  return (
    <>
      <PanelField
        label="Γράμμα"
        name="rack"
        value={p.item.rack ?? ''}
        onCommit={(text) => {
          const rack = upper(text.trim()).slice(0, 3);
          if (!rack) return false;
          set({ rack });
          return true;
        }}
      />
      <PanelField
        label={p.item.sides === 2 ? 'Θέσεις ανά πλευρά' : 'Θέσεις'}
        name="per"
        value={String(p.item.per ?? 0)}
        onCommit={number('per', WEAPON_LIMITS.per)}
      />
      <PanelField
        label="Πρώτος αριθμός"
        name="from"
        value={String(p.item.from ?? 1)}
        onCommit={number('from', WEAPON_LIMITS.from)}
      />
    </>
  );
}

/** Whose weapons are on this rack, in the draft. */
export function Counts({ view }: { view: RackView }) {
  const filled = view.sides.flat().flatMap((x) => (x.w ? [x.w] : []));
  const cadre = filled.filter((w) => w.holder?.cid).length;
  const nobody = filled.filter((w) => !w.holder && !w.other).length;
  const other = filled.filter((w) => w.other).length;
  const lines: [string, number][] = [
    [`Όπλα με θέση ${view.item.rack ?? ''}`, view.weapons],
    ['Στρατιωτών', view.weapons - cadre - nobody - other],
    ['Στελεχών', cadre],
    ['Αχρέωτα', nobody],
    ...(other ? [['Σε άλλη μονάδα ή πρόσωπο', other] as [string, number]] : []),
    ['Κενές θέσεις', view.free],
  ];
  return (
    <dl className="armory__counts">
      {lines.map(([word, n]) => (
        <div key={word}>
          <dt>{word}</dt>
          <dd>{n}</dd>
        </div>
      ))}
    </dl>
  );
}
