// The card of one θάλαμος on the overview: its drawing, or «Δεν έχει κάτοψη».
//
// Purpose: `RoomCard` (drawing and counts, a press opens it) and `EmptyCard` (draw it, or take another's drawing).
// Does NOT: count (model/overview.ts); a press changes the route or runs one command.
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-screen.test.ts, test/rooms-cadre-screen.test.ts.
import { createContext, useContext, useMemo } from 'react';
import type { Command } from '../../../../core/commands/types';
import { useNav, useReadOnly, useStore } from '../../../shared/model';
import { Button, MoreMenu } from '../../../shared/ui';
import { PlanView } from '../../../shared/ui/plan';
import { facesOf } from '../model/faces';
import { type Card, footOf } from '../model/overview';
import { sources, type RoomRow } from '../model/view';
import { roomRender, ROOM_LOOK } from './pieces';

/** «Όπως ο Θάλαμος 1»: one button, or a menu when more than one has a drawing or the one is of στελέχη. */
function CopyFrom({ from, onCopy }: { from: RoomRow[]; onCopy: (planId: string) => void }) {
  if (!from.length) return null;
  if (from.length === 1 && from[0].kind === 's')
    return (
      <Button variant="link" size="sm" onClick={() => onCopy(from[0].plan!.id)}>
        Όπως ο {from[0].name}
      </Button>
    );
  const rows = from.map((r) => ({ key: r.plan!.id, label: r.name, onClick: () => onCopy(r.plan!.id) }));
  return <MoreMenu small label="Όπως ο…" sections={[{ key: 'from', rows }]} />;
}

/** What a press on a θάλαμος does, when it is not «open it here» (a total shows its office first). */
export const CardPress = createContext<((rmId: number | string) => void) | null>(null);

function useOpenCard(): (rmId: number | string) => void {
  const nav = useNav();
  const press = useContext(CardPress);
  return press ?? ((rmId) => nav.set({ rmId, rmDraw: undefined }));
}

const peopleWord = (n: number) => (n === 1 ? '1 άτομο' : `${n} άτομα`);
const cardClass = (more: string, lit: boolean) => `roomcard${more}${lit ? ' is-found' : ''}`;
const routeId = (card: Card): number | string => card.room ?? card.key;
const copyInto = (card: Card, id: string): Command =>
  card.kind === 's'
    ? { t: 'copyRoomPlan', id, rooms: [card.room!] }
    : { t: 'copyRoomPlan', id, rooms: [], into: [card.key] };

/** A θάλαμος with no drawing. One of στελέχη is stored all the same, so its name opens it (to delete it). */
export function EmptyCard({ card, cards, lit }: { card: Card; cards: Card[]; lit: boolean }) {
  const ro = useReadOnly();
  const nav = useNav();
  const { run } = useStore();
  const openCard = useOpenCard();
  return (
    <article className={cardClass(' roomcard--empty', lit)}>
      <h2 className="roomcard__head">
        {card.kind === 's' ? (
          card.name
        ) : (
          <button type="button" className="rooms__link" onClick={() => openCard(card.key)}>
            {card.name}
          </button>
        )}
        {card.kind === 's' && <span>{peopleWord(card.people)}</span>}
      </h2>
      <div className="roomcard__none">
        <span>Δεν έχει κάτοψη</span>
        {!ro && (
          <>
            <Button variant="outline" size="sm" onClick={() => nav.set({ rmId: routeId(card), rmDraw: '1' })}>
              Σχεδίασέ τον
            </Button>
            <CopyFrom from={sources(cards, card.key)} onCopy={(id) => void run(copyInto(card, id))} />
          </>
        )}
      </div>
    </article>
  );
}

/** A θάλαμος with its drawing. */
export function RoomCard({ card, lit }: { card: Card; lit: boolean }) {
  const openCard = useOpenCard();
  const { state } = useStore();
  const plan = card.plan!;
  const render = useMemo(
    () => roomRender({ mini: true, faceOf: facesOf(state, plan) }),
    [state.people, state.cadreList, plan],
  );
  const count = card.count!;
  const foot = footOf(count);
  return (
    <article className={cardClass('', lit)}>
      <button type="button" className="roomcard__open" onClick={() => openCard(routeId(card))}>
        <span className="roomcard__head">
          {card.name}
          <span>
            {count.taken} / {count.beds - count.off}
          </span>
        </span>
        <span className="roomcard__picture" aria-hidden="true">
          <PlanView plan={plan} fit mini look={ROOM_LOOK} renderItem={render} />
        </span>
        <span className="roomcard__foot">
          {foot.free}
          {foot.noBed && <b>{foot.noBed}</b>}
        </span>
      </button>
    </article>
  );
}
