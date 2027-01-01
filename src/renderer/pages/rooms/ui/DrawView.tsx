// The drawing mode of a θάλαμος: a whole page with the drawing tool.
//
// Purpose: `DrawView` = the header buttons, `PlanEditor` with the beds and φοριαμοί, and the two windows.
// Does NOT: hold the draft (model/useDraw.ts) or know how a piece moves (shared/ui/plan).
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-screen.test.ts.
import { useMemo, useState } from 'react';
import type { RoomItem } from '../../../../core/model/roomPlan';
import { ROOM_PIECES } from '../../../../core/rooms/pieces';
import { useStore } from '../../../shared/model';
import { Button, Dialog, MoreMenu, PageHeader } from '../../../shared/ui';
import { PlanEditor } from '../../../shared/ui/plan';
import { wantFor, withLayout } from '../model/draw';
import { facesOf } from '../model/faces';
import { useDraw } from '../model/useDraw';
import { countsLine, hasPlaces, loseText, pieceTitle, type RoomRow } from '../model/view';
import { CopyDialog, type CopyTo } from './CopyDialog';
import { LeadFields, StateFields } from './DrawSide';
import { LayoutDialog } from './LayoutDialog';
import { roomRender, ROOM_LOOK } from './pieces';

const label = (item: RoomItem) =>
  pieceTitle(item, ROOM_PIECES.find((d) => d.k === item.k)?.name.replace(/…$/, '') ?? item.k);

type Draw = ReturnType<typeof useDraw>;

interface HeadProps {
  d: Draw;
  name: string;
  onAsk: (what: 'layout' | 'copy') => void;
  onSave: () => void;
}

function Head({ d, name, onAsk, onSave }: HeadProps) {
  const more = [
    { key: 'renumber', label: 'Αρίθμησε από την αρχή', onClick: d.renumber },
    { key: 'copy', label: 'Αντιγραφή σε άλλους…', onClick: () => onAsk('copy') },
  ];
  return (
    <PageHeader title={d.plan.kind === 'c' ? 'Σχεδίαση:' : `Σχεδίαση: ${name}`}>
      {d.plan.kind === 'c' && (
        <input
          className="ui-input rooms__rename"
          aria-label="Όνομα θαλάμου"
          maxLength={40}
          value={d.plan.name}
          onChange={(e) => d.rename(e.target.value)}
        />
      )}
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
      <MoreMenu small sections={[{ key: 'draw', rows: more }]} />
      {/* kept together when the row wraps */}
      <span className="rooms__end">
        <Button size="sm" variant="outline" onClick={d.cancel}>
          Άκυρο
        </Button>
        <Button size="sm" disabled={!!d.problem || d.idle} why={d.problem ?? 'Δεν υπάρχει αλλαγή'} onClick={onSave}>
          Αποθήκευση
        </Button>
      </span>
    </PageHeader>
  );
}

function LoseDialog({ text, onClose, onSave }: { text: string; onClose: () => void; onSave: () => void }) {
  return (
    <Dialog
      role="alertdialog"
      title="Αποθήκευση της κάτοψης"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={onSave}>Αποθήκευση</Button>
        </>
      }
    >
      <p className="rooms__note">{text}</p>
    </Dialog>
  );
}

/** The drawing mode of one room. */
export function DrawView({ row }: { row: RoomRow }) {
  const { state, run } = useStore();
  const d = useDraw(row);
  // a room with no drawing (a new one of στελέχη: with no bed) starts with the ready layouts
  const fresh = !row.plan || (row.kind === 'c' && !hasPlaces(row.plan));
  const [ask, setAsk] = useState<'layout' | 'copy' | null>(() => (fresh ? 'layout' : null));
  const badKey = d.bad.join();
  // why the key: `d.bad` is a new array each time; the drawing must only redraw when the red pieces change
  const render = useMemo(
    () => roomRender({ bad: d.bad, faceOf: facesOf(state, d.plan, { plain: true }) }),
    [badKey, state.people, state.cadreList, d.plan],
  );
  // what waits for the answer of «μένουν χωρίς κρεβάτι»
  const [losing, setLosing] = useState<(() => void) | null>(null);
  const guarded = (go: () => void) => {
    if (d.lost) setLosing(() => go);
    else go();
  };
  const fields = (item: RoomItem) => ({ item, plan: d.plan, onChange: d.change });
  const copy = async (to: CopyTo) => {
    if ((d.dirty || !d.stored) && !(await d.save())) return;
    setAsk(null);
    await run({ t: 'copyRoomPlan', id: d.plan.id, ...to });
  };
  return (
    <div className="rooms__draw">
      <Head d={d} name={row.name} onAsk={setAsk} onSave={() => guarded(() => void d.saveAndClose())} />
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
          start={wantFor(state, row.room ?? null)}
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
          from={row.key}
          saveFirst={d.dirty || !d.stored}
          why={d.problem}
          onCopy={(to) => guarded(() => void copy(to))}
          onClose={() => setAsk(null)}
        />
      )}
      {losing && (
        <LoseDialog
          text={d.lost}
          onClose={() => setLosing(null)}
          onSave={() => {
            setLosing(null);
            losing();
          }}
        />
      )}
    </div>
  );
}
