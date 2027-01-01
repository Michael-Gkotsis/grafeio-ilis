// The inside of a rack on the plan: its places as small boxes, its letter and «N εκτός».
//
// Purpose: `rackRender` = the `renderItem` of `PlanView` and `PlanEditor` for the pieces that hold weapons.
// Does NOT: press a single place (the rack is one button; the places are pressed in the panel) or count (core/armory).
// Owner layer: renderer/pages/weapons. Why: colour is never alone: each box has its spoken name.
// Covering test: test/weapon-plan-screen.test.ts.
import type { RackView, WeaponSlot } from '../../../../../core/armory/places';
import type { RackItem, WeaponPlan } from '../../../../../core/model/weaponPlan';
import { cx } from '../../../../shared/lib/cx';
import type { RenderItem } from '../../../../shared/ui/plan';
import { labelAbove } from '../../model/plan/labelSide';
import { slotLabel } from '../../model/plan/words';

/** What the picture shows of each place. */
export interface RackLook {
  views: ReadonlyMap<string, RackView>;
  picked?: (slot: WeaponSlot) => boolean;
  /** Places that are not marked fade; null = no marks. */
  mark?: ((slot: WeaponSlot, letter: string) => boolean) | null;
  /** Hide «N εκτός» (drawing mode). */
  plain?: boolean;
}

/** The classes of one place. */
const slotClass = (slot: WeaponSlot, look: RackLook, letter: string): string =>
  cx(
    'armory__slot',
    'armory__slot--' + slot.state,
    slot.w?.holder?.cid && 'armory__slot--cadre',
    look.picked?.(slot) && 'is-picked',
    look.mark && !look.mark(slot, letter) && 'is-dim',
  );

// The boxes of one side: along the longer side of the piece; `at`..`at + size` is the band across.
function Side(p: {
  slots: WeaponSlot[];
  look: RackLook;
  letter: string;
  length: number;
  upright: boolean;
  at: number;
  size: number;
}) {
  const step = p.length / p.slots.length;
  const gap = Math.min(1, step * 0.15);
  return (
    <>
      {p.slots.map((slot, i) => {
        const along = i * step + gap;
        const box = p.upright
          ? { x: p.at, y: along, width: p.size, height: step - 2 * gap }
          : { x: along, y: p.at, width: step - 2 * gap, height: p.size };
        return (
          // biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: a box in an SVG is not interactive; an SVG cannot hold an <img>
          <rect
            key={slot.no}
            className={slotClass(slot, p.look, p.letter)}
            rx={1}
            {...box}
            role="img"
            aria-label={slotLabel(p.letter, slot)}
          />
        );
      })}
    </>
  );
}

// The letter and «N εκτός»: under a lying piece (above it when something is there), beside a standing one.
function Name({
  item,
  view,
  plan,
  S,
  plain,
}: {
  item: RackItem;
  view?: RackView;
  plan: WeaponPlan;
  S: number;
  plain?: boolean;
}) {
  const w = item.w * S;
  const h = item.h * S;
  const upright = item.h > item.w;
  const out = !plain && view?.out ? `${view.out} εκτός` : '';
  const middle = !upright && (view?.sides.length ?? 0) > 1 && h >= 40;
  const left = upright && (item.x + item.w + 140) * S > plan.w * S;
  const above = !upright && !middle && labelAbove(plan, item, 22 / S);
  const x = upright ? (left ? -8 : w + 8) : middle ? w / 2 : 4;
  const y = upright || middle ? h / 2 + 6 : above ? -6 : h + 17;
  return (
    <text className={cx('armory__name', left && 'armory__name--end', middle && 'armory__name--mid')} x={x} y={y}>
      {item.rack}
      {out && (
        <tspan className="armory__out" dx={6}>
          {out}
        </tspan>
      )}
    </text>
  );
}

/** The `renderItem` of the racks of `plan`. */
export function rackRender(plan: WeaponPlan, look: RackLook): RenderItem<RackItem> {
  return (item, S) => {
    const w = item.w * S;
    const h = item.h * S;
    const upright = item.h > item.w;
    const view = item.id ? look.views.get(item.id) : undefined;
    const across = upright ? w : h;
    const sides = view?.sides.length ?? 1;
    const size = across * (sides > 1 ? 0.34 : 0.62);
    const edge = across * (sides > 1 ? 0.08 : 0.19);
    return (
      <>
        <rect className="armory__back" width={w} height={h} />
        {view?.sides.map((slots, side) => (
          <Side
            // biome-ignore lint/suspicious/noArrayIndexKey: the sides of a rack never move
            key={side}
            slots={slots}
            look={look}
            letter={item.rack ?? ''}
            length={upright ? h : w}
            upright={upright}
            at={side ? across - edge - size : edge}
            size={size}
          />
        ))}
        {item.rack && <Name item={item} view={view} plan={plan} S={S} plain={look.plain} />}
      </>
    );
  };
}
