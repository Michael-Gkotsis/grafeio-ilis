// The tab «Σχέδιο» of a total: for each office its name and the cards of its own page. A press shows that office.
//
// Purpose: `TotalPlans`.
// Does NOT: draw a card (Overview `Grid`) or count (model/overview.ts on the state of ONE office).
// Owner layer: renderer/pages/rooms.
// Why: the cards read the store, so each office gets the store with its own state; 60 rooms a company are many
//   drawings, so the offices are drawn a few at a time.
// Covering test: test/rooms-total.test.ts.
import type { OfficeState } from '../../../../core/outs/homeStates';
import { StoreCtx, useOrg, useStore } from '../../../shared/model';
import { useParts } from '../../../shared/ui';
import { type Kinds, viewOf } from '../model/kinds';
import { CardPress } from './Cards';
import { Grid } from './Overview';
import { useShowOffice } from './useShowOffice';

/** Offices drawn at first and added each time. */
const STEP = 3;
const NOBODY: Set<string> = new Set();

function OfficePlans({ office, kinds }: { office: OfficeState; kinds: Kinds }) {
  const store = useStore();
  const { org } = useOrg();
  const show = useShowOffice();
  const to = office.id === org?.self.id ? null : office.id;
  const own = viewOf(office.state, '').kinds;
  return (
    <section className="roomstotal__office">
      <h2>{office.name}</h2>
      <StoreCtx.Provider value={{ ...store, state: office.state }}>
        <CardPress.Provider value={(rmId) => show(to, rmId)}>
          <Grid found={NOBODY} kinds={{ s: own.s && kinds.s, c: own.c && kinds.c }} />
        </CardPress.Provider>
      </StoreCtx.Provider>
    </section>
  );
}

export function TotalPlans({ offices, kinds }: { offices: OfficeState[]; kinds: Kinds }) {
  const shown = offices.filter((o) => {
    const own = viewOf(o.state, '').kinds;
    return (own.s && kinds.s) || (own.c && kinds.c);
  });
  const parts = useParts(shown.length, STEP);
  return (
    <div className="roomstotal" onScroll={parts.onScroll}>
      {shown.slice(0, parts.count).map((o) => (
        <OfficePlans key={o.id} office={o} kinds={kinds} />
      ))}
    </div>
  );
}
