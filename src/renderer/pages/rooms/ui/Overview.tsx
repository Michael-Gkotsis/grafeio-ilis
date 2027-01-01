// The overview of «Θάλαμοι»: a card for every θάλαμος.
//
// Purpose: `Overview` = the sums and the grid of cards (a small picture, or how to draw a room with none).
// Does NOT: open a window: a press changes the route or runs one command.
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-screen.test.ts.
import { useMemo } from 'react';
import { useNav, useStore, useReadOnly } from '../../../shared/model';
import { Button, MoreMenu, PageHeader } from '../../../shared/ui';
import { PlanView } from '../../../shared/ui/plan';
import { bedWord, countsLine, lockWord, roomRows, sources, totals, type RoomRow } from '../model/view';
import { roomRender, ROOM_LOOK } from './pieces';

const MINI = roomRender({ mini: true });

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

function EmptyCard({ row, rows }: { row: RoomRow; rows: RoomRow[] }) {
  const ro = useReadOnly();
  const nav = useNav();
  const { run } = useStore();
  return (
    <article className="roomcard roomcard--empty">
      <h2 className="roomcard__head">{row.name}</h2>
      <div className="roomcard__none">
        <span>Δεν έχει κάτοψη</span>
        {!ro && (
          <>
            <Button variant="outline" size="sm" onClick={() => nav.set({ rmId: row.room, rmDraw: '1' })}>
              Σχεδίασέ τον
            </Button>
            <CopyFrom
              from={sources(rows, row.room)}
              onCopy={(id) => void run({ t: 'copyRoomPlan', id, rooms: [row.room] })}
            />
          </>
        )}
      </div>
    </article>
  );
}

function RoomCard({ row }: { row: RoomRow }) {
  const nav = useNav();
  const plan = row.plan!;
  return (
    <article className="roomcard">
      <button type="button" className="roomcard__open" onClick={() => nav.set({ rmId: row.room })}>
        <span className="roomcard__head">{row.name}</span>
        <span className="roomcard__picture" aria-hidden="true">
          <PlanView plan={plan} fit mini look={ROOM_LOOK} renderItem={MINI} />
        </span>
        <span className="roomcard__foot">{countsLine(plan)}</span>
      </button>
    </article>
  );
}

/** Every room. */
export function Overview() {
  const { state } = useStore();
  const rows = useMemo(() => roomRows(state), [state]);
  const sum = useMemo(() => totals(rows), [rows]);
  return (
    <>
      <PageHeader title="Θάλαμοι" />
      <p className="rooms__sums">
        <span>
          <b>{sum.beds}</b> {bedWord(sum.beds).split(' ')[1]}
        </span>
        <span>
          <b>{sum.lockers}</b> {lockWord(sum.lockers).split(' ')[1]}
        </span>
        {sum.off > 0 && (
          <span className="rooms__off">
            <b>{sum.off}</b> χαλασμένα
          </span>
        )}
      </p>
      <div className="rooms__grid">
        {rows.map((r) => (r.plan ? <RoomCard key={r.room} row={r} /> : <EmptyCard key={r.room} row={r} rows={rows} />))}
      </div>
    </>
  );
}
