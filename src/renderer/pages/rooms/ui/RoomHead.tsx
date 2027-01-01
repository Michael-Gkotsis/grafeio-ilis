// The head of the page of one θάλαμος, and the question before its drawing is deleted.
//
// Purpose: `RoomHead` = back, name, counts, «Σχεδίαση» and the menu; `DropDialog`.
// Does NOT: change the drawing (DrawView.tsx).
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-screen.test.ts.
import { RoomPrintButton } from '../../../features/room-print';
import { useNav, useReadOnly, useStore } from '../../../shared/model';
import { Button, Dialog, MoreMenu } from '../../../shared/ui';
import { roomIndex } from '../../../../core/rooms/roomIndex';
import { countsOf } from '../../../../core/rooms/plans';
import { paperSvg } from '../model/paperSvg';
import { useNightCount } from '../model/useNight';
import { loseText, type RoomRow } from '../model/view';

// «17 από 19 κρεβάτια · 14 από 16 φοριαμοί».
function useTaken(row: RoomRow): string {
  const { state } = useStore();
  const here = roomIndex(state).slots.filter((at) => at.plan.id === row.plan!.id && at.live.length);
  const beds = here.filter((at) => at.bed).length;
  const c = countsOf(row.plan!);
  return `${beds} από ${c.beds} κρεβάτια · ${here.length - beds} από ${c.lockers} φοριαμοί`;
}

export function RoomHead({ row, onAsk }: { row: RoomRow; onAsk: (what: 'copy' | 'drop') => void }) {
  const nav = useNav();
  const ro = useReadOnly();
  const taken = useTaken(row);
  const night = useNightCount(row.plan?.id ?? '');
  const menu = [
    { key: 'copy', label: 'Αντιγραφή σε άλλους…', onClick: () => onAsk('copy') },
    { key: 'drop', label: 'Σβήσε την κάτοψη…', onClick: () => onAsk('drop'), danger: true },
  ];
  return (
    <div className="page-head">
      <div className="rooms__crumbs">
        <button type="button" className="rooms__back" onClick={() => nav.set({ rmId: undefined })}>
          ‹ Θάλαμοι
        </button>
        <h1>{row.name}</h1>
      </div>
      <span className="rooms__counts">{night ?? taken}</span>
      <span className="rooms__end">
        {row.exists && <RoomPrintButton draw={paperSvg} start={row.plan!.id} />}
        {!ro && (
          <>
            {row.exists && (
              <Button variant="outline" onClick={() => nav.set({ rmDraw: '1' })}>
                Σχεδίαση
              </Button>
            )}
            <MoreMenu sections={[{ key: 'room', rows: row.exists ? menu : menu.slice(1) }]} />
          </>
        )}
      </span>
    </div>
  );
}

export function DropDialog({ row, onClose }: { row: RoomRow; onClose: () => void }) {
  const { state, run } = useStore();
  const nav = useNav();
  const plan = row.plan!;
  const drop = async () => {
    if (!(await run({ t: 'deleteRoomPlan', id: plan.id }))) return;
    nav.set({ rmId: undefined });
  };
  const lose = loseText(state, plan);
  return (
    <Dialog
      role="alertdialog"
      title="Σβήσε την κάτοψη"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Άκυρο
          </Button>
          <Button variant="destructive" onClick={() => void drop()}>
            Σβήσε την κάτοψη
          </Button>
        </>
      }
    >
      <p className="rooms__note">
        {row.kind === 'c' ? 'Σβήνεται ο θάλαμος' : 'Σβήνεται η κάτοψη'} «{row.name}». {lose}
      </p>
    </Dialog>
  );
}
