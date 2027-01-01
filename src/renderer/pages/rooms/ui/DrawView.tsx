// The drawing mode of a θάλαμος: a whole page with the drawing tool.
//
// Purpose: `DrawView` = the header buttons, `PlanEditor` with the beds and φοριαμοί, and the two windows.
// Does NOT: hold the draft (model/useDraw.ts) or know how a piece moves (shared/ui/plan).
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-screen.test.ts.
import { useMemo, useState } from 'react';
import type { RoomItem } from '../../../../core/model/roomPlan';
import { ROOM_PIECES } from '../../../../core/rooms/pieces';
import { useStore } from '../../../shared/model';
import { Button, PageHeader } from '../../../shared/ui';
import { PlanEditor } from '../../../shared/ui/plan';
import { wantFor, withLayout } from '../model/draw';
import { useDraw } from '../model/useDraw';
import { countsLine, loseText, pieceTitle, type RoomRow } from '../model/view';
import { CopyDialog } from './CopyDialog';
import { LeadFields, StateFields } from './DrawSide';
import { LayoutDialog } from './LayoutDialog';
import { roomRender, ROOM_LOOK } from './pieces';

const label = (item: RoomItem) =>
  pieceTitle(item, ROOM_PIECES.find((d) => d.k === item.k)?.name.replace(/…$/, '') ?? item.k);

type Draw = ReturnType<typeof useDraw>;

function Head({ d, name, onAsk }: { d: Draw; name: string; onAsk: (what: 'layout' | 'copy') => void }) {
  return (
    <PageHeader title={`Σχεδίαση: ${name}`}>
      {d.problem && (
        <span className="rooms__why" role="alert">
          {d.problem}
        </span>
      )}
      <Button size="sm" variant="outline" disabled={!d.canUndo} why="Δεν υπάρχει αλλαγή" onClick={d.undo}>
        Αναίρεση
      </Button>
      <Button size="sm" variant="outline" onClick={() => onAsk('layout')}>
        Έτοιμη διάταξη…
      </Button>
      <Button size="sm" variant="outline" onClick={d.renumber}>
        Αρίθμησε από την αρχή
      </Button>
      <Button size="sm" variant="outline" onClick={() => onAsk('copy')}>
        Αντιγραφή σε άλλους…
      </Button>
      {/* kept together when the row wraps */}
      <span className="rooms__end">
        <Button size="sm" variant="outline" onClick={d.cancel}>
          Άκυρο
        </Button>
        <Button
          size="sm"
          disabled={!!d.problem || d.idle}
          why={d.problem ?? 'Δεν υπάρχει αλλαγή'}
          onClick={() => void d.saveAndClose()}
        >
          Αποθήκευση
        </Button>
      </span>
    </PageHeader>
  );
}

/** The drawing mode of one room. */
export function DrawView({ row }: { row: RoomRow }) {
  const { state, run } = useStore();
  const d = useDraw(row.room);
  // a room with no drawing starts with the ready layouts
  const [ask, setAsk] = useState<'layout' | 'copy' | null>(() => (row.plan ? null : 'layout'));
  const badKey = d.bad.join();
  // why the key: `d.bad` is a new array each time; the drawing must only redraw when the red pieces change
  const render = useMemo(() => roomRender({ bad: d.bad }), [badKey]);
  const fields = (item: RoomItem) => ({ item, plan: d.plan, onChange: d.change });
  const copy = async (rooms: number[]) => {
    if ((d.dirty || !d.stored) && !(await d.save())) return;
    setAsk(null);
    await run({ t: 'copyRoomPlan', id: d.plan.id, rooms });
  };
  return (
    <div className="rooms__draw">
      <Head d={d} name={row.name} onAsk={setAsk} />
      <PlanEditor<RoomItem>
        plan={d.plan}
        onChange={(p) => d.change(p as typeof d.plan)}
        onUndo={d.undo}
        pieces={ROOM_PIECES}
        make={d.make}
        selected={d.selected}
        onSelect={d.setSelected}
        look={ROOM_LOOK}
        renderItem={render}
        label={label}
        lead={(item) => <LeadFields {...fields(item)} />}
        fields={(item) => <StateFields {...fields(item)} />}
        empty={<p className="rooms__note">Διάλεξε ένα κομμάτι.</p>}
        summary={countsLine(d.plan)}
      />
      {ask === 'layout' && (
        <LayoutDialog
          plan={d.plan}
          start={wantFor(state, row.room)}
          warn={d.stored ? loseText(state, d.stored) : ''}
          onClose={() => setAsk(null)}
          onPut={(id, want) => {
            d.change(withLayout(d.plan, id, want, d.newId));
            d.setSelected(null);
            setAsk(null);
          }}
        />
      )}
      {ask === 'copy' && (
        <CopyDialog
          from={row.room}
          saveFirst={d.dirty || !d.stored}
          why={d.problem}
          onCopy={(rooms) => void copy(rooms)}
          onClose={() => setAsk(null)}
        />
      )}
    </div>
  );
}
