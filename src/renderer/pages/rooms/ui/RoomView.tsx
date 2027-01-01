// One θάλαμος: its drawing large and the selected piece at the right.
//
// Purpose: `RoomView` with «Σχεδίαση» and the menu («Αντιγραφή σε άλλους…», «Σβήσε την κάτοψη…»).
// Does NOT: change the drawing (DrawView.tsx).
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-screen.test.ts.
import { useRef, useState } from 'react';
import type { RoomItem, RoomPlan } from '../../../../core/model/roomPlan';
import { useNav, useReadOnly, useStore } from '../../../shared/model';
import { Button, Dialog, MoreMenu } from '../../../shared/ui';
import { Marks, PlanView, useScale } from '../../../shared/ui/plan';
import { countsLine, loseText, pieceTitle, type RoomRow } from '../model/view';
import { CopyDialog } from './CopyDialog';
import { roomRender, ROOM_LOOK } from './pieces';
import { PieceSide, RoomSide } from './side/PieceSide';

const FULL = roomRender();
const label = (item: RoomItem) => pieceTitle(item, item.label ?? item.k);

function Picture({ plan, selected, onItem }: { plan: RoomPlan; selected?: RoomItem; onItem: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const S = useScale(box, plan.w, plan.h);
  return (
    <div className="rooms__sheet" ref={box}>
      <PlanView
        plan={plan}
        scale={S}
        look={ROOM_LOOK}
        renderItem={FULL}
        label={label}
        onItem={onItem}
        selected={selected?.id ?? null}
        over={selected && <Marks item={selected} S={S} />}
      />
    </div>
  );
}

function Head({ row, onAsk }: { row: RoomRow; onAsk: (what: 'copy' | 'drop') => void }) {
  const nav = useNav();
  const ro = useReadOnly();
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
      <span className="rooms__counts">{countsLine(row.plan!)}</span>
      {!ro && (
        <span className="rooms__end">
          {row.exists && (
            <Button variant="outline" onClick={() => nav.set({ rmDraw: '1' })}>
              Σχεδίαση
            </Button>
          )}
          <MoreMenu sections={[{ key: 'room', rows: row.exists ? menu : menu.slice(1) }]} />
        </span>
      )}
    </div>
  );
}

function DropDialog({ row, onClose }: { row: RoomRow; onClose: () => void }) {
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
        Σβήνεται η κάτοψη «{row.name}». {lose}
      </p>
    </Dialog>
  );
}

/** The page of one room that has a drawing. */
export function RoomView({ row }: { row: RoomRow }) {
  const { run } = useStore();
  const plan = row.plan!;
  const [picked, setPicked] = useState<string | null>(null);
  const [ask, setAsk] = useState<'copy' | 'drop' | null>(null);
  const item = plan.items.find((i) => i.id === picked);
  const copy = (rooms: number[]) => {
    setAsk(null);
    void run({ t: 'copyRoomPlan', id: plan.id, rooms });
  };
  return (
    <div className="rooms__room">
      <Head row={row} onAsk={setAsk} />
      <div className="rooms__cols">
        <Picture plan={plan} selected={item} onItem={setPicked} />
        <div className="rooms__side">{item ? <PieceSide item={item} /> : <RoomSide plan={plan} />}</div>
      </div>
      {ask === 'copy' && <CopyDialog from={row.room} onCopy={copy} onClose={() => setAsk(null)} />}
      {ask === 'drop' && <DropDialog row={row} onClose={() => setAsk(null)} />}
    </div>
  );
}
