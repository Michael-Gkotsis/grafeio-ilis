// The screen «Θάλαμοι»: the overview, one room, or the drawing mode (route params `rmId`, `rmDraw`).
//
// Purpose: `RoomsScreen` picks the page: a total draws ui/RoomsTotal.tsx.
// Does NOT: show a θάλαμος of a side whose function is closed.
// Owner layer: renderer/pages/rooms. Why: a lazy page (route `rooms`); a plan is drawn only when someone asks.
// @decision Michael 1/1/2027: he draws the plan of each θάλαμος himself.
// Covering test: test/rooms-screen.test.ts.
import { lazy, Suspense, useMemo } from 'react';
import { useNav, useReadOnly, useScope, useStore } from '../../../shared/model';
import { Button, PageHeader } from '../../../shared/ui';
import { openKinds, viewOf } from '../model/kinds';
import { roomRows } from '../model/view';
import { DrawView } from './DrawView';
import { Overview } from './Overview';
import { RoomView } from './RoomView';

const RoomsTotal = lazy(() => import('./RoomsTotal'));

function NoRooms({ soldiers }: { soldiers: boolean }) {
  const nav = useNav();
  const ro = useReadOnly();
  return (
    <>
      <PageHeader title="Θάλαμοι" />
      <div className="rooms__nothing">
        <p>Η μονάδα δεν έχει θαλάμους.</p>
        {!ro && soldiers && <Button onClick={() => nav.go('templates', { tab: 'rooms' })}>Θάλαμοι και ουλαμοί…</Button>}
      </div>
    </>
  );
}

/** «Θάλαμοι»: of one office, or (lazy) of all the offices of a total. */
export function RoomsScreen() {
  if (!useScope().all) return <OneOffice />;
  return (
    <div className="rooms">
      <Suspense fallback={null}>
        <RoomsTotal />
      </Suspense>
    </div>
  );
}

function OneOffice() {
  const { state } = useStore();
  const nav = useNav();
  const ro = useReadOnly();
  const rows = useMemo(() => roomRows(state), [state]);
  const open = openKinds(state.settings);
  const { kinds } = viewOf(state, '');
  const row = rows.find((r) => r.key === String(nav.params.rmId) && open[r.kind]);
  const page = () => {
    if (!kinds.s && !kinds.c) return <NoRooms soldiers={open.s} />;
    if (row && nav.params.rmDraw && !ro && row.exists) return <DrawView key={row.key} row={row} />;
    if (row?.plan) return <RoomView key={row.key} row={row} />;
    return <Overview />;
  };
  return <div className="rooms">{page()}</div>;
}
