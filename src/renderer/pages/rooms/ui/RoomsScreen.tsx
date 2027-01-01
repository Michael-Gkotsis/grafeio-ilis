// The screen «Θάλαμοι»: the overview, one room, or the drawing mode (route params `rmId`, `rmDraw`).
//
// Purpose: `RoomsScreen` picks the page.
// Does NOT: show the cadre's own rooms (a later step).
// Owner layer: renderer/pages/rooms. Why: a lazy page (route `rooms`); a plan is drawn only when someone asks.
// @decision Michael 1/1/2027: he draws the plan of each θάλαμος himself.
// Covering test: test/rooms-screen.test.ts.
import { useMemo } from 'react';
import { useNav, useReadOnly, useStore } from '../../../shared/model';
import { Button, PageHeader } from '../../../shared/ui';
import { roomRows } from '../model/view';
import { DrawView } from './DrawView';
import { Overview } from './Overview';
import { RoomView } from './RoomView';

function NoRooms() {
  const nav = useNav();
  const ro = useReadOnly();
  return (
    <>
      <PageHeader title="Θάλαμοι" />
      <div className="rooms__nothing">
        <p>Η μονάδα δεν έχει θαλάμους.</p>
        {!ro && <Button onClick={() => nav.go('templates', { tab: 'rooms' })}>Θάλαμοι και ουλαμοί…</Button>}
      </div>
    </>
  );
}

/** «Θάλαμοι». */
export function RoomsScreen() {
  const { state } = useStore();
  const nav = useNav();
  const ro = useReadOnly();
  const rows = useMemo(() => roomRows(state), [state]);
  const row = rows.find((r) => r.room === Number(nav.params.rmId));
  const page = () => {
    if (!rows.length) return <NoRooms />;
    if (row && nav.params.rmDraw && !ro && row.exists) return <DrawView key={row.room} row={row} />;
    if (row?.plan) return <RoomView key={row.room} row={row} />;
    return <Overview />;
  };
  return <div className="rooms">{page()}</div>;
}
