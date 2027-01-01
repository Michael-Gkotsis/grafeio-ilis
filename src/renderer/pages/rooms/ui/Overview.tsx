// The overview of «Θάλαμοι»: the number line, a card for every θάλαμος, and «Χωρίς κρεβάτι».
//
// Purpose: `Overview` = the tabs, «Βρες άτομο», the switch of soldiers and στελέχη, the numbers (some are filters) and
//   the cards.
// Does NOT: count (model/overview.ts); a press changes the route or runs one command.
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-screen.test.ts, test/rooms-people.test.ts.
import { useMemo, useState } from 'react';
import { OfficeRow } from '../../../widgets/office-row';
import { RoomPrintButton } from '../../../features/room-print';
import { useNav, useStore, useReadOnly } from '../../../shared/model';
import { Button, PageHeader, Segmented, Tabs } from '../../../shared/ui';
import { type Kinds, oneKind, viewOf } from '../model/kinds';
import { type FilterKey, filtered, findWho, overview } from '../model/overview';
import { useBedCounts } from '../model/useBedCounts';
import { paperSvg } from '../model/paperSvg';
import { bedWord, lockWord } from '../model/view';
import { CadreBand, CardOf } from './CadreBand';
import { CoverTab } from './CoverTab';
import { NoBedTab } from './NoBedTab';
import { Sleepers } from './Sleepers';
import { SpreadDialog } from './SpreadDialog';

function Sums({
  total,
  filter,
  onFilter,
  kind,
}: {
  kind: 's' | 'c' | undefined;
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
      <Sleepers kind={kind} />
    </div>
  );
}

/** The cards of the soldiers' θάλαμοι and, under them, of the στελέχη. */
export function Grid({ filter, found, kinds }: { filter?: FilterKey; found: Set<string>; kinds: Kinds }) {
  const { state } = useStore();
  const { cards } = useMemo(() => overview(state, kinds), [state, kinds.s, kinds.c]);
  const shown = filtered(cards, filter);
  const soldiers = shown.filter((c) => c.kind === 's');
  return (
    <>
      {soldiers.length > 0 && (
        <div className="rooms__grid">
          {soldiers.map((c) => (
            <CardOf key={c.key} card={c} cards={cards} lit={found.has(c.key)} />
          ))}
        </div>
      )}
      {kinds.c && (
        <CadreBand cards={shown.filter((c) => c.kind === 'c')} all={cards} lit={found} add={!filter} band={kinds.s} />
      )}
    </>
  );
}

const SWITCH = [
  { value: 's', label: 'Στρατιώτες' },
  { value: 'c', label: 'Στελέχη' },
  { value: '', label: 'Όλοι' },
];

/** Every θάλαμος. */
export function Overview() {
  const { state } = useStore();
  const nav = useNav();
  const ro = useReadOnly();
  // giving a place is one command, so one office below gets it as an order; the paper stays closed until it is its own
  const noPlace = useReadOnly('order');
  const pick = (nav.params.rmK as string | undefined) ?? '';
  const { kinds, choice } = viewOf(state, pick);
  const { cards, total } = useMemo(() => overview(state, kinds), [state, kinds.s, kinds.c]);
  const [query, setQuery] = useState('');
  const [spread, setSpread] = useState(false);
  const who = useMemo(() => findWho(state, query, kinds), [state, query, kinds.s, kinds.c]);
  const found = new Set(who.map((w) => w.key));
  const count = useBedCounts(oneKind(kinds));
  const filter = nav.params.rmF as FilterKey | undefined;
  const tab = nav.params.rmTab === 'nobed' || nav.params.rmTab === 'table' ? nav.params.rmTab : 'plan';
  const open = () => {
    const hit = who.find((w) => cards.some((c) => c.key === w.key && c.plan));
    if (hit) nav.set({ rmId: hit.room ?? hit.key, rmSel: hit.who });
  };
  return (
    <>
      <PageHeader title="Θάλαμοι">
        {choice && (
          <span className="rooms__switch">
            <Segmented
              label="Ποιοι θάλαμοι"
              value={pick === 's' || pick === 'c' ? pick : ''}
              onChange={(k) => nav.set({ rmK: k || undefined })}
              items={SWITCH}
            />
          </span>
        )}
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
            {!ro && !!state.roomPlans?.length && <RoomPrintButton draw={paperSvg} only={oneKind(kinds)} />}
            {!noPlace && (total.noBed > 0 || total.noLocker > 0) && (
              <Button variant="outline" onClick={() => setSpread(true)}>
                Μοίρασε όσους λείπουν
              </Button>
            )}
          </span>
        </div>
      </PageHeader>
      <OfficeRow count={count} />
      {tab === 'table' ? (
        <CoverTab kind={oneKind(kinds)} />
      ) : tab === 'nobed' ? (
        <NoBedTab kinds={kinds} />
      ) : (
        <>
          <Sums kind={oneKind(kinds)} total={total} filter={filter} onFilter={(rmF) => nav.set({ rmF })} />
          <Grid filter={filter} found={found} kinds={kinds} />
        </>
      )}
      {spread && <SpreadDialog plan={null} kinds={kinds} onClose={() => setSpread(false)} />}
    </>
  );
}
