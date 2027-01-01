// The rows «Κρεβάτι» and «Φοριαμός» of a soldier or cadre card.
//
// Purpose: `PlaceRows` = two rows of the `<dl class="kv">`, each a link to the drawing with the person chosen.
// Does NOT: give or take a bed (the screen «Θάλαμοι» does) or show anything with no stored κάτοψη.
// Owner layer: renderer/entities/room-place. Why: both cards say the same words. Covering test: test/room-cards.test.ts.
import type { WhoRef } from '../../../../core/model/roomPlan';
import { fnShown } from '../../../shared/lib/functions';
import { useNav, useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { cardPlaces, type PlaceLine } from '../model/places';

/** Props of `PlaceRows`. */
export interface PlaceRowsProps {
  who: WhoRef;
  /** Closes the card before the drawing opens. */
  onLeave: () => void;
}

export function PlaceRows({ who, onLeave }: PlaceRowsProps) {
  const { state } = useStore();
  const nav = useNav();
  if (!state.roomPlans?.length || !fnShown(state.settings, 'rooms', who.startsWith('c:') ? 'c' : 'p')) return null;
  const { bed, lockers } = cardPlaces(state, who);
  const value = (line: PlaceLine) =>
    line.to ? (
      <Button
        variant="link"
        onClick={() => {
          onLeave();
          // also clears what the screen «Θάλαμοι» had open, when the card is over it
          nav.go('rooms', { rmId: undefined, rmWho: undefined, rmTab: undefined, rmDraw: undefined, ...line.to });
        }}
      >
        {line.text}
      </Button>
    ) : (
      line.text
    );
  return (
    <>
      {bed && <dt className="kv__full">Κρεβάτι</dt>}
      {bed && <dd className="kv__full">{value(bed)}</dd>}
      {lockers && <dt className="kv__full">Φοριαμός</dt>}
      {lockers && <dd className="kv__full">{value(lockers)}</dd>}
    </>
  );
}
