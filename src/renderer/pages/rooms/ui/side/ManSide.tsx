// The side column for a chosen man: where he sleeps and what can be done.
//
// Purpose: `ManSide` = name, places, «Άλλο κρεβάτι…», «Φοριαμοί…», «Άδειασε το κρεβάτι», «Καρτέλα».
// Does NOT: run a rule (model/useRoom.ts).
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-people.test.ts.
import { useState } from 'react';
import type { RoomPlan, WhoRef } from '../../../../../core/model/roomPlan';
import { whoName } from '../../../../../core/rooms/places';
import { roomIndex } from '../../../../../core/rooms/roomIndex';
import { useNav, useReadOnly, useStore } from '../../../../shared/model';
import { Button } from '../../../../shared/ui';
import { bedChoices, doorsAway } from '../../model/cadre';
import { openKinds } from '../../model/kinds';
import { nightLine } from '../../model/night';
import { manLine } from '../../model/people';
import { useNight } from '../../model/useNight';
import type { Room } from '../../model/useRoom';
import { PeopleSearch } from './PeopleList';

export function ManSide({ who, plan, room }: { who: WhoRef; plan: RoomPlan; room: Room }) {
  const { state } = useStore();
  const nav = useNav();
  const ro = useReadOnly('order');
  const night = useNight();
  const bed = roomIndex(state).bedOf.get(who);
  const here = bed?.plan.id === plan.id ? bed : undefined;
  const [other, setOther] = useState(false);
  const card = () => (who.startsWith('p:') ? nav.openPerson(+who.slice(2)) : nav.openCadre(who.slice(2)));
  return (
    <section className="rooms__man">
      <h2 className="rooms__side-title">{whoName(state, who)}</h2>
      <p className="rooms__side-sub">{manLine(state, who, plan.id, true)}</p>
      {night && here && <p className="rooms__tonight">{nightLine(night.at(who))}</p>}
      {doorsAway(state, who, plan.id).map((d) => (
        <button
          key={d.key}
          type="button"
          className="rooms__link rooms__away"
          onClick={() => nav.set({ rmId: d.rmId, rmSel: who })}
        >
          {d.text}
        </button>
      ))}
      <div className="rooms__acts">
        {!ro && (
          <>
            <Button variant="outline" size="sm" onClick={() => room.start('bed', who)}>
              {bed ? 'Άλλο κρεβάτι…' : 'Κρεβάτι…'}
            </Button>
            <Button variant="outline" size="sm" onClick={() => room.start('lock', who)}>
              Φοριαμοί…
            </Button>
            {bed && (
              <Button variant="outline" size="sm" onClick={() => void room.send({ t: 'leaveBed', who })}>
                Άδειασε το κρεβάτι
              </Button>
            )}
            {here && (
              <Button variant="outline" size="sm" aria-expanded={other} onClick={() => setOther(!other)}>
                Βάλε άλλον εδώ…
              </Button>
            )}
          </>
        )}
        <Button variant="outline" size="sm" onClick={card}>
          Καρτέλα
        </Button>
      </div>
      {other && here && !ro && (
        <PeopleSearch
          title="Βάλε άτομο"
          groups={bedChoices(state, plan, openKinds(state.settings)).map((g) => ({
            ...g,
            rows: g.rows.filter((r) => r.who !== who),
          }))}
          onPick={(next) => room.place(next, here.item.id, here.i)}
        />
      )}
    </section>
  );
}
