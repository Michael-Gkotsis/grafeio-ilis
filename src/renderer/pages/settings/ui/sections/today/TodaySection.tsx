// «Ρυθμίσεις › Σήμερα»: which widgets the page «Σήμερα» draws, in what order and size, and what is inside them.
//
// Purpose: `TodaySection`: the board at the left, the panel at the right («+ Πρόσθεσε» is open at the start); up to
//   1200 px the panel is inside the board, under the picked widget.
// Does NOT: draw «Σήμερα» or hold the rules (model/useTodayBoard.ts).
// Owner layer: renderer/pages/settings. Why: BEM block `twset` (the page itself is `tw`).
// Covering test: test/today-board-screen.test.ts.
import { useEffect, useRef, useState } from 'react';
import { useNav, useReadOnly, useTodayPicker, Writable } from '../../../../../shared/model';
import { Button, Card } from '../../../../../shared/ui';
import { useMedia } from '../../../../../shared/ui/useMedia';
import { useTodayBoard } from '../../../model/useTodayBoard';
import { Board } from './Board';
import { AddPanel, WidgetPanel } from './Panel';

/** The picked widget, and the focus on the head of its panel after a press that took its button away. */
function usePicked(narrow: boolean) {
  const [picked, setPicked] = useState('add');
  const head = useRef<HTMLHeadingElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const focus = useRef(false);
  const show = useRef(false);
  useEffect(() => {
    if (focus.current) head.current?.focus();
    // in a narrow window the panel opens under the widget, perhaps below the edge of the window
    if (show.current) box.current?.scrollIntoView?.({ block: 'nearest' });
    focus.current = false;
    show.current = false;
  });
  const pick = (id: string) => {
    show.current = narrow;
    setPicked(id);
  };
  const open = (id: string) => {
    focus.current = true;
    setPicked(id);
  };
  return { picked, pick, open, head, box };
}

export function TodaySection() {
  const m = useTodayBoard();
  const nav = useNav();
  const readOnly = useReadOnly();
  const picker = useTodayPicker();
  const [adding, setAdding] = useState(false);
  // the width of todaySet.css where the side column goes
  const narrow = useMedia('(max-width: 1200px)');
  const { picked, pick, open, head, box } = usePicked(narrow);
  // a widget that went (an undo, a closed function) leaves the panel of «Πρόσθεσε»
  const item = m.board.find((b) => b.id === picked);
  const actions = (
    <div className="twset__acts">
      <Writable>
        <Button variant="outline" disabled={!m.stored} why="Είναι ήδη όπως τα έφερε η εφαρμογή" onClick={m.reset}>
          Όπως τα έφερε η εφαρμογή
        </Button>
      </Writable>
      <Button variant="outline" onClick={() => nav.go('home')}>
        Άνοιξε το Σήμερα
      </Button>
    </div>
  );
  const panel = !readOnly && (
    <div className="twset__panel" ref={box}>
      {item ? (
        <WidgetPanel key={item.id} m={m} item={item} head={head} onRemoved={() => open('add')} />
      ) : (
        <AddPanel m={m} head={head} onAdded={open} onViews={() => setAdding(true)} />
      )}
    </div>
  );
  return (
    <Card title="Σήμερα" actions={actions}>
      <div className="twset">
        <Board
          items={m.board}
          picked={item ? picked : 'add'}
          readOnly={readOnly}
          panel={narrow && panel}
          onPick={pick}
          onDrop={m.drop}
        />
        {!narrow && panel}
      </div>
      {adding && picker(() => setAdding(false))}
    </Card>
  );
}
