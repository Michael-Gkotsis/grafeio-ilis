// The θάλαμοι of στελέχη on the overview, and the window of a new one.
//
// Purpose: `CardOf` (which card a θάλαμος gets) and `CadreBand` = the band «Στελέχη», the cards, «+ Νέος θάλαμος
//   στελεχών».
// Does NOT: draw the room: a new one is saved empty and opens in the drawing mode.
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-cadre-screen.test.ts.
// @decision Michael 1/1/2027: the same θάλαμοι for the στελέχη.
import { useState } from 'react';
import { useNav, useReadOnly, useStore } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';
import { newCadrePlan } from '../model/draw';
import type { Card } from '../model/overview';
import { hasPlaces, nameProblem, newName } from '../model/view';
import { EmptyCard, RoomCard } from './Cards';

/** The card of a θάλαμος: one of στελέχη with no bed and no φοριαμός has no drawing yet. */
export function CardOf({ card, cards, lit }: { card: Card; cards: Card[]; lit: boolean }) {
  const drawn = card.plan && (card.kind === 's' || hasPlaces(card.plan));
  return drawn ? <RoomCard card={card} lit={lit} /> : <EmptyCard card={card} cards={cards} lit={lit} />;
}

const FORM = 'rooms-new';

function NewRoomDialog({ onClose }: { onClose: () => void }) {
  const { state, run } = useStore();
  const nav = useNav();
  const [name, setName] = useState(() => newName(state));
  const problem = nameProblem(state, name);
  const make = async () => {
    if (problem) return;
    const plan = newCadrePlan(name.trim(), () => crypto.randomUUID());
    if (!(await run({ t: 'saveRoomPlan', plan }))) return;
    nav.set({ rmId: plan.id, rmDraw: '1' });
  };
  return (
    <Dialog
      title="Νέος θάλαμος στελεχών"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Άκυρο
          </Button>
          <Button type="submit" form={FORM} disabled={!!problem} why={problem}>
            Σχεδίασέ τον
          </Button>
        </>
      }
    >
      <form
        id={FORM}
        onSubmit={(e) => {
          e.preventDefault();
          void make();
        }}
      >
        <input
          className="ui-input"
          aria-label="Όνομα θαλάμου"
          data-autofocus=""
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        {problem && <p className="rooms__why">{problem}</p>}
      </form>
    </Dialog>
  );
}

/**
 * @param cards - the θάλαμοι of στελέχη to draw
 * @param all - every card, for «Όπως ο…»
 * @param add - false while a filter is on
 */
export function CadreBand(props: { cards: Card[]; all: Card[]; lit: Set<string>; add: boolean; band: boolean }) {
  const ro = useReadOnly();
  const [naming, setNaming] = useState(false);
  const add = props.add && !ro;
  if (!props.cards.length && !add) return null;
  return (
    <>
      {props.band && <h2 className="rooms__band">Στελέχη</h2>}
      <div className="rooms__grid">
        {props.cards.map((c) => (
          <CardOf key={c.key} card={c} cards={props.all} lit={props.lit.has(c.key)} />
        ))}
        {add && (
          <button type="button" className="rooms__add" onClick={() => setNaming(true)}>
            + Νέος θάλαμος στελεχών
          </button>
        )}
      </div>
      {naming && <NewRoomDialog onClose={() => setNaming(false)} />}
    </>
  );
}
