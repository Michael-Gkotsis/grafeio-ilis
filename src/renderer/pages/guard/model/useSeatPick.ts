// The numbers behind the picker «Ποιος μπαίνει στη θέση;»: the groups, the order, «Γιατί πρώτος» and the room filter.
// Purpose: `useSeatPick` computes, once per change of its inputs, `rows` (Μπορούν, Έχουν έξοδο, Δεν μπορούν), the line of
//   each name (`seatMeta`, `orderWhy`) and the rooms to choose from (PR 2.19: P-156, P-108, P-201, P-267 d).
// Does NOT: place anybody (the dialog calls `G.assign` / `G.blocked`) or draw (ui/SeatPickDialog.tsx).
// Owner layer: renderer/pages/guard. Why: the dialog stays under the size limit, and the order and the lines are read
//   once for the whole list, not once for each row.
// Covering test: test/pr219-seat-pick.test.ts.
import { useMemo, useState } from 'react';
import { roomsOn, type Person } from '../../../../shared/domain';
import { belowIndex, officeLabelOf, poolsLine } from '../../../../core/org';
import { useOrg, usePool } from '../../../shared/model';
import { guardUnavailable, orderFor, pickPeople } from '../../../../shared/rules';
import { dutyIndexOf } from '../../../../core/duty/dutyIndex';
import { orderWhy } from '../../../../core/duty/orderWhy';
import { exitOnly, withoutAllExits } from '../../../../core/duty/pickExit';
import { seatMeta } from './seatMeta';
import { seatPickRows } from './seatPick';
import type { Guard } from './useGuard';

/** The rooms of the people, in number order (empty when the unit has no rooms). */
export const roomsOfPeople = (people: readonly Person[]): number[] =>
  [...new Set(people.filter((p) => p.active && !p.cid && p.room != null).map((p) => p.room as number))].sort(
    (a, b) => a - b,
  );

/** The state of the picker of the seat `k` of the day shown. */
export function useSeatPick(G: Guard, k: string) {
  const { state, date, g } = G;
  const holder = g[k] || null;
  const [q, setQ] = useState('');
  const [room, setRoom] = useState<number | null>(null);
  const people = useMemo(() => pickPeople(state), [state]);
  // with 0 rooms the room choice is not offered (PR 2.29)
  // a man of an office below has the room of his company: only the unit's own rooms are offered
  const rooms = useMemo(
    () => (roomsOn(state.settings) ? roomsOfPeople(people.filter((p) => belowIndex(p.id) === null)) : []),
    [people, state.settings],
  );
  const { pools } = usePool();
  const { org } = useOrg();
  const sources = useMemo(() => poolsLine(pools, G.today, org?.remindDays ?? 1), [pools, G.today, org?.remindDays]);
  const order = useMemo(() => orderFor(state, date, k), [state, date, k]);
  const whyOf = useMemo(() => {
    const idx = dutyIndexOf(state);
    return new Map(people.map((p) => [p.id, guardUnavailable(state, date, p.id, k, idx) || null]));
  }, [people, state, date, k]);
  const exitMen = useMemo(() => {
    const idx = dutyIndexOf(state);
    return new Set(
      people
        .filter((p) =>
          exitOnly(state, date, p.id, whyOf.get(p.id), (s2) => guardUnavailable(s2, date, p.id, k, idx) || null),
        )
        .map((p) => p.id),
    );
  }, [people, whyOf, state, date, k]);
  // why only then: the second order is as slow as the first one, and only the men of «Έχουν έξοδο» are put in it
  const orderExit = useMemo(
    () => (exitMen.size ? orderFor(withoutAllExits(state, date), date, k) : []),
    [exitMen, state, date, k],
  );
  const rows = useMemo(
    () =>
      seatPickRows({
        people,
        order,
        holder,
        unavailable: (p) => whyOf.get(p.id),
        q,
        exitOnly: (p) => exitMen.has(p.id),
        orderExit,
        room,
        settings: state.settings,
        own: state.ownFields,
      }),
    [people, order, holder, whyOf, q, exitMen, orderExit, room, state.settings, state.ownFields],
  );
  // «Γιατί πρώτος» for the people who can and who have an exit: the ones the sergeant may choose
  const lead = useMemo(
    () => [...order.filter((id) => !exitMen.has(id) && !whyOf.get(id)), ...orderExit.filter((id) => exitMen.has(id))],
    [order, orderExit, exitMen, whyOf],
  );
  // every man who may be shown under «Μπορούν» / «Έχουν έξοδο», read ONCE: the search and the room filter only hide rows,
  // so typing a letter never runs the fairness numbers again
  const orderLine = useMemo(
    () => orderWhy(state, date, holder != null && !lead.includes(holder) ? [...lead, holder] : lead, lead),
    [state, date, lead, holder],
  );
  const officeOf = (p: Person) => officeLabelOf(pools, p.id);
  const metaOf = (p: Person) => seatMeta(state, date, p);
  return {
    holder,
    q,
    setQ,
    room,
    setRoom,
    rooms,
    pools,
    sources,
    officeOf,
    rows,
    orderLine,
    metaOf,
    exitCount: exitMen.size,
  };
}

/** What {@link useSeatPick} returns. */
export type SeatPick = ReturnType<typeof useSeatPick>;
