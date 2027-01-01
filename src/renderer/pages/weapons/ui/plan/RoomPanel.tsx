// The right panel with no rack chosen: each rack with its places, and the weapons with no place.
//
// Purpose: `RoomPanel` (the table of the room) and `LoosePanel` (the weapons with no place, or on no plan, by name).
// Does NOT: count (core/armory) or keep which is shown (PlanMode).
// Owner layer: renderer/pages/weapons. Covering test: test/weapon-plan-screen.test.ts.
import type { Armory, PlanWeapon, RackView } from '../../../../../core/armory/places';
import { seatTxt } from '../../../../../core/weapons/weaponKeys';
import { cx } from '../../../../shared/lib/cx';
import { useReadOnly } from '../../../../shared/model/Writable';
import { Button } from '../../../../shared/ui';
import { holderWords, rackName, roomLine, weaponsWord } from '../../model/plan/words';
import { useOpenWeapon } from './openWeapon';

/** Which list of weapons with no place is open. */
export type Loose = 'noPlace' | 'off';

// The part of the places that are in (olive) and out (amber).
function Bar({ r }: { r: Pick<RackView, 'places' | 'free' | 'out'> }) {
  const part = (n: number) => ({ '--armory-part': `${r.places ? (n / r.places) * 100 : 0}%` }) as React.CSSProperties;
  return (
    <span className="armory__bar" aria-hidden="true">
      <i style={part(r.places - r.free - r.out)} />
      <i className="armory__bar-out" style={part(r.out)} />
    </span>
  );
}

const sum = (racks: RackView[]) => ({
  places: racks.reduce((n, r) => n + r.places, 0),
  out: racks.reduce((n, r) => n + r.out, 0),
  free: racks.reduce((n, r) => n + r.free, 0),
});

/** The table of the room. */
export function RoomPanel(p: {
  name: string;
  armory: Armory;
  racks: RackView[];
  onRack: (id: string) => void;
  onLoose: (which: Loose) => void;
}) {
  const total = sum(p.racks);
  const full = total.places ? Math.round(((total.places - total.free) / total.places) * 100) : 0;
  const { noPlace, off } = p.armory;
  return (
    <>
      <div className="armory__head">
        <h2>{p.name}</h2>
        <p>{roomLine(p.racks)}</p>
      </div>
      <div className="armory__table">
        <div className="armory__row armory__row--head">
          <span />
          <span>Θέσεις</span>
          <span>Εκτός</span>
          <span>Κενές</span>
          <span />
        </div>
        {p.racks.map((r) => (
          <button key={r.item.id} type="button" className="armory__row" onClick={() => p.onRack(r.item.id)}>
            <span data-tip={rackName(r.item)}>{rackName(r.item)}</span>
            <span>{r.places}</span>
            <span className={cx(r.out ? 'armory__warn' : 'armory__faint')}>{r.out}</span>
            <span className={cx(!r.free && 'armory__faint')}>{r.free}</span>
            <Bar r={r} />
          </button>
        ))}
        <div className="armory__row armory__row--total">
          <span>Σύνολο</span>
          <span>{total.places}</span>
          <span className={cx(total.out && 'armory__warn')}>{total.out}</span>
          <span>{total.free}</span>
          <span>{full}%</span>
        </div>
      </div>
      {noPlace.length > 0 && (
        <p className="armory__note">
          <Button variant="link" size="sm" onClick={() => p.onLoose('noPlace')}>
            {weaponsWord(noPlace.length)} χωρίς θέση
          </Button>
        </p>
      )}
      {off.length > 0 && (
        <p className="armory__note">
          <Button variant="link" size="sm" onClick={() => p.onLoose('off')}>
            {weaponsWord(off.length)} με θέση που δεν είναι στο σχέδιο
          </Button>
        </p>
      )}
    </>
  );
}

/** The weapons with no place on a plan, by name; a row opens the card (in a read-only office it is text). */
export function LoosePanel(p: { which: Loose; weapons: PlanWeapon[]; onBack: () => void }) {
  const open = useOpenWeapon();
  const ro = useReadOnly();
  const Row = ro ? 'div' : 'button';
  return (
    <>
      <div className="armory__head">
        <h2>{p.which === 'noPlace' ? 'Χωρίς θέση' : 'Εκτός σχεδίου'}</h2>
        <p>{weaponsWord(p.weapons.length)}</p>
      </div>
      <p className="armory__note">
        <Button variant="link" size="sm" onClick={p.onBack}>
          Πίσω στον χώρο
        </Button>
      </p>
      <div className="armory__who">
        {p.weapons.map((w) => (
          <Row
            key={w.assetKey}
            {...(ro
              ? { className: 'armory__man armory__man--still' }
              : { type: 'button', className: 'armory__man', onClick: () => open(w) })}
          >
            <b>{seatTxt(w.rack, w.wpos) || '—'}</b>
            <span>{w.weapon}</span>
            <span data-tip={holderWords(w)}>{holderWords(w)}</span>
            <span />
          </Row>
        ))}
      </div>
    </>
  );
}
