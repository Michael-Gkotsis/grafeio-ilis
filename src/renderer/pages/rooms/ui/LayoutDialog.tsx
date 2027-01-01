// The window «Έτοιμη διάταξη»: how many beds and φοριαμοί, and six pictures for this room.
//
// Purpose: `LayoutDialog`; «Βάλ' την» gives the chosen layout and numbers to the caller.
// Does NOT: change the drawing itself.
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-screen.test.ts.
import { useMemo, useState } from 'react';
import type { RoomPlan } from '../../../../core/model/roomPlan';
import {
  LAYOUTS,
  layoutFit,
  layoutItems,
  layoutWant,
  type LayoutId,
  type LayoutWant,
} from '../../../../core/rooms/layouts';
import { cx } from '../../../shared/lib/cx';
import { Button, Dialog, Select } from '../../../shared/ui';
import { PlanView } from '../../../shared/ui/plan';
import { roomRender, ROOM_LOOK } from './pieces';

const MINI = roomRender({ mini: true });
const GAPS = [0, 10, 20, 30, 40, 50, 60, 80, 100];
const KINDS = [
  ['bunks', 'κουκέτες', 'κουκέτα'],
  ['singles', 'μονά', 'μονό'],
  ['lockers', 'φοριαμοί', 'φοριαμός'],
] as const;

/** «10 κουκέτες, 16 φοριαμοί», or «Χωρούν 8 από 10 κουκέτες» for what does not fit. */
export function fitText(id: LayoutId, want: LayoutWant, fit: { bunks: number; singles: number; lockers: number }) {
  const asked = layoutWant(id, want);
  const short = KINDS.filter(([k]) => fit[k] < asked[k]);
  if (short.length) return short.map(([k, many]) => `Χωρούν ${fit[k]} από ${asked[k]} ${many}`).join(', ');
  return KINDS.filter(([k]) => fit[k])
    .map(([k, many, one]) => `${fit[k]} ${fit[k] === 1 ? one : many}`)
    .join(', ');
}

function Num({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: Select is the control
    <label className="rooms__want">
      <span>{label}</span>
      <Select value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label}>
        {Array.from({ length: Math.max(max, value) + 1 }, (_, i) => i).map((count) => (
          <option key={count} value={count}>
            {count}
          </option>
        ))}
      </Select>
    </label>
  );
}

function Wants({ want, set }: { want: LayoutWant; set: (w: LayoutWant) => void }) {
  return (
    <div className="rooms__wants">
      <Num label="Κουκέτες" value={want.bunks} max={40} onChange={(bunks) => set({ ...want, bunks })} />
      <Num label="Μονά" value={want.singles} max={40} onChange={(singles) => set({ ...want, singles })} />
      <Num label="Φοριαμοί" value={want.lockers} max={80} onChange={(lockers) => set({ ...want, lockers })} />
      {/* biome-ignore lint/a11y/noLabelWithoutControl: Select is the control */}
      <label className="rooms__want">
        <span>Απόσταση κρεβατιών</span>
        <Select
          value={want.gap}
          onChange={(e) => set({ ...want, gap: Number(e.target.value) })}
          aria-label="Απόσταση κρεβατιών"
        >
          {GAPS.map((g) => (
            <option key={g} value={g}>
              {g} εκ.
            </option>
          ))}
        </Select>
      </label>
    </div>
  );
}

/** Props of `LayoutDialog`. */
export interface LayoutDialogProps {
  plan: RoomPlan;
  start: LayoutWant;
  /** «Τα N άτομα χάνουν το κρεβάτι τους.»; '' when nobody sleeps there. */
  warn: string;
  onPut: (id: LayoutId, want: LayoutWant) => void;
  onClose: () => void;
}

/** The six ready layouts of a room of this size. */
export function LayoutDialog({ plan, start, warn, onPut, onClose }: LayoutDialogProps) {
  const [want, setWant] = useState(start);
  const [chosen, setChosen] = useState<LayoutId>('bunks2');
  const pictures = useMemo(() => {
    let n = 0;
    return LAYOUTS.map((l) => {
      const items = layoutItems(l.id, plan, want, () => `${l.id}-${++n}`);
      return { ...l, plan: { ...plan, items }, text: fitText(l.id, want, layoutFit(items)) };
    });
  }, [plan, want]);
  return (
    <Dialog
      title="Έτοιμη διάταξη"
      size="xl"
      onClose={onClose}
      dirty={false}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={() => onPut(chosen, want)}>Βάλ' την</Button>
        </>
      }
    >
      <Wants want={want} set={setWant} />
      {warn && <p className="rooms__why">{warn}</p>}
      <div className="rooms__layouts">
        {pictures.map((p) => (
          <button
            key={p.id}
            type="button"
            className={cx('rooms__layout', chosen === p.id && 'is-on')}
            aria-pressed={chosen === p.id}
            onClick={() => setChosen(p.id)}
          >
            <span className="rooms__layout-name">{p.name}</span>
            <span className="rooms__layout-fit">{p.text}</span>
            <span className="rooms__layout-picture" aria-hidden="true">
              <PlanView plan={p.plan} fit mini look={ROOM_LOOK} renderItem={MINI} />
            </span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}
