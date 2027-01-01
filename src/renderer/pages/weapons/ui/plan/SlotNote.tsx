// The line under a rack for a place that cannot be ticked.
//
// Purpose: `SlotNote`: a free place offers «Βάλε όπλο σε αυτή τη θέση…» (the weapons with no place: of
//   soldiers, of στελέχη and unassigned); a weapon
//   that cannot be ticked says why and opens its card.
//   `SlotInfo` = the same line of the read-only plan: who has the place and why it is out, with no button.
// Does NOT: choose the command that gives the place (model/plan/put.ts).
// Owner layer: renderer/pages/weapons. Covering test: test/weapon-plan-screen.test.ts.
import type { PlanWeapon, WeaponSlot } from '../../../../../core/armory/places';
import { roomWord } from '../../../../../core/model/roomNames';
import { seatTxt } from '../../../../../core/weapons/weaponKeys';
import { useStore } from '../../../../shared/model';
import { Button, Select } from '../../../../shared/ui';
import { holderWords } from '../../model/plan/words';
import { useOpenWeapon } from './openWeapon';

export interface SlotNoteProps {
  slot: WeaponSlot;
  letter: string;
  /** Weapons with no place. */
  noPlace: PlanWeapon[];
  onPut: (w: PlanWeapon, rack: string, wpos: string) => void;
}

/** Who has a place, in the copy of an office below. */
export function SlotInfo({ slot, letter }: { slot: WeaponSlot; letter: string }) {
  const { settings } = useStore().state;
  const w = slot.w;
  const text = w
    ? [w.weapon, holderWords(w), roomWord(settings, w.holder?.room, ''), w.why].filter(Boolean).join(' · ')
    : 'κενή θέση';
  return (
    <div className="armory__say" role="status">
      <span>
        <b>{seatTxt(letter, slot.no)}</b> {text}
        {slot.more ? ` · και ${slot.more} ακόμα στην ίδια θέση` : ''}
      </span>
    </div>
  );
}

/** The note of one place. */
export function SlotNote(p: SlotNoteProps) {
  const open = useOpenWeapon();
  const at = seatTxt(p.letter, p.slot.no);
  const w = p.slot.w;
  if (w)
    return (
      <div className="armory__say" role="status">
        <span>
          <b>{at}</b> {w.weapon} · {holderWords(w)}
          {w.why && ' · ' + w.why}
        </span>
        <Button variant="link" size="sm" onClick={() => open(w)}>
          Άνοιξε την καρτέλα
        </Button>
      </div>
    );
  // a weapon that another unit has needs no place here
  const list = p.noPlace.filter((x) => !x.other);
  return (
    <div className="armory__say" role="status">
      <span>
        <b>{at}</b> κενή θέση
      </span>
      {list.length > 0 && (
        <Select
          className="ui-select"
          aria-label="Βάλε όπλο σε αυτή τη θέση"
          value=""
          onChange={(e) => {
            const chosen = list.find((x) => x.assetKey === e.target.value);
            if (chosen) p.onPut(chosen, p.letter, String(p.slot.no));
          }}
        >
          <option value="">Βάλε όπλο σε αυτή τη θέση…</option>
          {list.map((x) => (
            <option key={x.assetKey} value={x.assetKey}>
              {x.weapon} · {holderWords(x)}
            </option>
          ))}
        </Select>
      )}
    </div>
  );
}
