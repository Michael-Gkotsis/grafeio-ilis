// The overview of «Θάλαμοι»: the number line, a card for every θάλαμος, and «Χωρίς κρεβάτι».
//
// Purpose: `Overview` = the tabs, «Βρες άτομο», the numbers (some are filters) and the grid of cards.
// Does NOT: count (model/overview.ts); a press changes the route or runs one command.
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-screen.test.ts, test/rooms-people.test.ts.
import { useMemo, useState } from 'react';
import { useNav, useStore, useReadOnly } from '../../../shared/model';
import { Button, MoreMenu, PageHeader, Tabs } from '../../../shared/ui';
import { PlanView } from '../../../shared/ui/plan';
import { facesOf } from '../model/faces';
import { type Card, type FilterKey, filtered, findWho, footOf, overview } from '../model/overview';
import { bedWord, lockWord, sources, type RoomRow } from '../model/view';
import { CoverTab } from './CoverTab';
import { NoBedTab } from './NoBedTab';
import { roomRender, ROOM_LOOK } from './pieces';
import { Sleepers } from './Sleepers';
import { SpreadDialog } from './SpreadDialog';

/** «Όπως ο Θάλαμος 1»: one button, or a menu when more than one room has a drawing. */
function CopyFrom({ from, onCopy }: { from: RoomRow[]; onCopy: (planId: string) => void }) {
  if (!from.length) return null;
  if (from.length === 1)
    return (
      <Button variant="link" size="sm" onClick={() => onCopy(from[0].plan!.id)}>
        Όπως ο {from[0].name}
      </Button>
    );
  const rows = from.map((r) => ({ key: r.plan!.id, label: r.name, onClick: () => onCopy(r.plan!.id) }));
  return <MoreMenu small label="Όπως ο…" sections={[{ key: 'from', rows }]} />;
}

const peopleWord = (n: number) => (n === 1 ? '1 άτομο' : `${n} άτομα`);
const cardClass = (more: string, lit: boolean) => `roomcard${more}${lit ? ' is-found' : ''}`;

function EmptyCard({ card, cards, lit }: { card: Card; cards: Card[]; lit: boolean }) {
  const ro = useReadOnly();
  const nav = useNav();
  const { run } = useStore();
  return (
    <article className={cardClass(' roomcard--empty', lit)}>
      <h2 className="roomcard__head">
        {card.name}
        <span>{peopleWord(card.people)}</span>
      </h2>
      <div className="roomcard__none">
        <span>Δεν έχει κάτοψη</span>
        {!ro && (
          <>
            <Button variant="outline" size="sm" onClick={() => nav.set({ rmId: card.room, rmDraw: '1' })}>
              Σχεδίασέ τον
            </Button>
            <CopyFrom
              from={sources(cards, card.room)}
              onCopy={(id) => void run({ t: 'copyRoomPlan', id, rooms: [card.room] })}
            />
          </>
        )}
      </div>
    </article>
  );
}

function RoomCard({ card, lit }: { card: Card; lit: boolean }) {
  const nav = useNav();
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
      <button type="button" className="roomcard__open" onClick={() => nav.set({ rmId: card.room })}>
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

function Sums({
  total,
  filter,
  onFilter,
}: {
  total: ReturnType<typeof overview>['total'];
  filter?: FilterKey;
  onFilter: (k?: FilterKey) => void;
}) {
  const chip = (key: FilterKey, word: string, tone = '') => (
    <button
      type="button"
      className={`rooms__num rooms__num--press ${total[key] ? tone : ''}`}
      aria-pressed={filter === key}
      onClick={() => onFilter(filter === key ? undefined : key)}
    >
      <b>{total[key]}</b> {word}
    </button>
  );
  const num = (n: number, word: string) => (
    <span className="rooms__num">
      <b>{n}</b> {word}
    </span>
  );
  return (
    <div className="rooms__sums">
      {num(total.beds, bedWord(total.beds).split(' ')[1])}
      {num(total.taken, total.taken === 1 ? 'πιασμένο' : 'πιασμένα')}
      {chip('free', total.free === 1 ? 'ελεύθερο' : 'ελεύθερα')}
      {chip('noBed', 'χωρίς κρεβάτι', 'rooms__num--warn')}
      {num(total.lockers, lockWord(total.lockers).split(' ')[1])}
      {chip('shared', total.shared === 1 ? 'κοινός' : 'κοινοί')}
      {chip('noLocker', 'χωρίς φοριαμό', 'rooms__num--warn')}
      {(total.off > 0 || filter === 'off') &&
        chip('off', total.off === 1 ? 'χαλασμένο' : 'χαλασμένα', 'rooms__num--bad')}
      <Sleepers />
    </div>
  );
}

function Grid({ cards, filter, found }: { cards: Card[]; filter?: FilterKey; found: Set<number> }) {
  return (
    <div className="rooms__grid">
      {filtered(cards, filter).map((c) =>
        c.plan ? (
          <RoomCard key={c.room} card={c} lit={found.has(c.room)} />
        ) : (
          <EmptyCard key={c.room} card={c} cards={cards} lit={found.has(c.room)} />
        ),
      )}
    </div>
  );
}

/** Every room. */
export function Overview() {
  const { state } = useStore();
  const nav = useNav();
  const ro = useReadOnly();
  const { cards, total } = useMemo(() => overview(state), [state]);
  const [query, setQuery] = useState('');
  const [spread, setSpread] = useState(false);
  const who = useMemo(() => findWho(state, query), [state, query]);
  const found = new Set(who.map((w) => w.room));
  const filter = nav.params.rmF as FilterKey | undefined;
  const tab = nav.params.rmTab === 'nobed' || nav.params.rmTab === 'table' ? nav.params.rmTab : 'plan';
  const open = () => {
    const hit = who.find((w) => cards.some((c) => c.room === w.room && c.plan));
    if (hit) nav.set({ rmId: hit.room, rmSel: hit.who });
  };
  return (
    <>
      <PageHeader title="Θάλαμοι">
        <div className="rooms__bar">
          <Tabs
            value={tab}
            onChange={(t) => nav.set({ rmTab: t === 'plan' ? undefined : t })}
            items={[
              { value: 'plan', label: 'Σχέδιο' },
              { value: 'table', label: 'Πίνακας' },
              { value: 'nobed', label: `Χωρίς κρεβάτι (${total.noBed})` },
            ]}
          />
          <span className="rooms__end">
            {tab === 'plan' && (
              <input
                className="ui-input rooms__find"
                type="search"
                placeholder="Βρες άτομο"
                aria-label="Βρες άτομο"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') open();
                }}
              />
            )}
            {!ro && (total.noBed > 0 || total.noLocker > 0) && (
              <Button variant="outline" onClick={() => setSpread(true)}>
                Μοίρασε όσους λείπουν
              </Button>
            )}
          </span>
        </div>
      </PageHeader>
      {tab === 'table' ? (
        <CoverTab />
      ) : tab === 'nobed' ? (
        <NoBedTab />
      ) : (
        <>
          <Sums total={total} filter={filter} onFilter={(rmF) => nav.set({ rmF })} />
          <Grid cards={cards} filter={filter} found={found} />
        </>
      )}
      {spread && <SpreadDialog plan={null} onClose={() => setSpread(false)} />}
    </>
  );
}
