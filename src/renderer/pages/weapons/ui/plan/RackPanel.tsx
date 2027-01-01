// The right panel of one rack: its places large, 10 in a row, and the ticked men under them.
//
// Purpose: `RackPanel`. A press ticks (model/plan/usePlanPick.ts); the arrows move between the places; Space ticks.
//   With no `pick` and `free` (the copy of an office below) nothing is ticked: a press says who has the place.
// Does NOT: decide who can be ticked (model/plan/marks.ts).
// Owner layer: renderer/pages/weapons. Covering test: test/weapon-plan-screen.test.ts.
import { type KeyboardEvent, type MouseEvent, useEffect, useRef, useState } from 'react';
import { rackId } from '../../../../../core/armory/paper';
import type { RackView, WeaponSlot } from '../../../../../core/armory/places';
import { roomWord } from '../../../../../core/model/roomNames';
import { seatTxt } from '../../../../../core/weapons/weaponKeys';
import { ArmoryPrint } from '../../../../features/armory-print';
import { cx } from '../../../../shared/lib/cx';
import { useStore } from '../../../../shared/model';
import { useReadOnly } from '../../../../shared/model/Writable';
import { Button } from '../../../../shared/ui';
import { paperSvg } from '../../model/plan/paperSvg';
import type { PlanPick } from '../../model/plan/usePlanPick';
import { holderWords, rackName, shortWhy, slotLabel, weaponsWord } from '../../model/plan/words';
import { useOpenWeapon } from './openWeapon';
import { SlotInfo, SlotNote, type SlotNoteProps } from './SlotNote';

const ROW = 10;
const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -ROW, ArrowDown: ROW };

interface RackPanelProps {
  view: RackView;
  /** Missing = read only. */
  pick?: PlanPick;
  mark?: ((slot: WeaponSlot, letter: string) => boolean) | null;
  /** Opened with the keyboard: the first place takes the focus. */
  focus: boolean;
  onBack: () => void;
  /** Missing = read only. */
  free?: Omit<SlotNoteProps, 'slot' | 'letter'>;
}

// One place as a large button.
function Cell(p: {
  slot: WeaponSlot;
  props: RackPanelProps;
  index: number;
  tab: number;
  onShow: (slot: WeaponSlot) => void;
}) {
  const { slot, props } = p;
  const letter = props.view.item.rack ?? '';
  const picked = props.pick?.picked(slot) ?? false;
  return (
    <button
      type="button"
      className={cx(
        'armory__cell',
        'armory__cell--' + slot.state,
        picked && 'is-picked',
        props.mark && !props.mark(slot, letter) && 'is-dim',
      )}
      data-cell={p.index}
      tabIndex={p.tab === p.index ? 0 : -1}
      aria-pressed={props.pick ? picked : undefined}
      aria-label={slotLabel(letter, slot)}
      data-why={slot.state === 'out' ? shortWhy(slot.w!.why) : undefined}
      data-tip={slot.w ? slotLabel(letter, slot) : undefined}
      onClick={(e: MouseEvent) => (props.pick ? props.pick.press(slot, props.view, e.shiftKey) : p.onShow(slot))}
    >
      {slot.w?.holder?.cid && (
        <i className="armory__cadre" aria-hidden="true">
          Σ
        </i>
      )}
      {slot.no}
    </button>
  );
}

// The ticked men of this rack; a row opens the card.
function Ticked({ props, pick }: { props: RackPanelProps; pick: PlanPick }) {
  const open = useOpenWeapon();
  const { settings } = useStore().state;
  const slots = props.view.sides.flat().filter((x) => pick.picked(x));
  return (
    <div className="armory__who">
      {slots.map((x) => (
        <button key={x.no} type="button" className="armory__man" onClick={() => open(x.w!)}>
          <b>{seatTxt(props.view.item.rack, x.no)}</b>
          <span>{x.w!.weapon}</span>
          <span data-tip={holderWords(x.w!)}>{holderWords(x.w!)}</span>
          <span>{roomWord(settings, x.w!.holder?.room, '')}</span>
        </button>
      ))}
    </div>
  );
}

/** One rack. */
export function RackPanel(props: RackPanelProps) {
  const { view, pick, focus } = props;
  const box = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState(0);
  const [print, setPrint] = useState(false);
  // the place a press shows in the read-only panel
  const [seen, setSeen] = useState<WeaponSlot | null>(null);
  const ro = useReadOnly();
  const cells = view.sides.flat();
  useEffect(() => {
    setTab(0);
    setSeen(null);
    if (focus) box.current?.querySelector<HTMLElement>('[data-cell="0"]')?.focus();
  }, [view.item.id]);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      props.onBack();
      return;
    }
    const step = STEPS[e.key];
    if (!step) return;
    e.preventDefault();
    const at = Number((e.target as HTMLElement).dataset.cell ?? 0);
    const next = Math.min(cells.length - 1, Math.max(0, at + step));
    setTab(next);
    box.current?.querySelector<HTMLElement>(`[data-cell="${next}"]`)?.focus();
  };
  const before = (side: number) => view.sides.slice(0, side).reduce((n, x) => n + x.length, 0);
  return (
    <>
      <div className="armory__head">
        <h2>{rackName(view.item)}</h2>
        <p>
          {weaponsWord(view.weapons)}
          {view.out > 0 && <b className="armory__warn">, {view.out} εκτός</b>}
        </p>
        {!ro && (
          <Button variant="link" size="sm" onClick={() => setPrint(true)}>
            Εκτύπωση…
          </Button>
        )}
        <Button variant="link" size="sm" onClick={props.onBack}>
          Όλος ο χώρος
        </Button>
      </div>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the keys of the places come up to here */}
      <div ref={box} onKeyDown={onKey}>
        {view.sides.map((side, s) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the sides of a rack never move
          <div key={s} className="armory__grid">
            {side.map((slot, i) => (
              <Cell key={slot.no} slot={slot} props={props} index={before(s) + i} tab={tab} onShow={setSeen} />
            ))}
          </div>
        ))}
      </div>
      {pick?.note && props.free && <SlotNote slot={pick.note} letter={view.item.rack ?? ''} {...props.free} />}
      {pick ? <Ticked props={props} pick={pick} /> : seen && <SlotInfo slot={seen} letter={view.item.rack ?? ''} />}
      <ArmoryPrint
        open={print}
        draw={paperSvg}
        start={{ what: 'rack', key: rackId(view) }}
        onClose={() => setPrint(false)}
      />
    </>
  );
}
