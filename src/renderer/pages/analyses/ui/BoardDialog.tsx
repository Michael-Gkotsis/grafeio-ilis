// The window «Άλλαξε τις κάρτες»: the cards in order (▲ ▼, «Φαρδιά», «×») and what can be added; «Αποθήκευση» is ONE `setBoard`.
//
// Purpose: `BoardDialog` holds the draft (model/boardDraft.ts) and draws «Στον πίνακα» and «Πρόσθεσε» (`BoardAdd`); the note
//   «8 το πολύ» says why a full board takes no more.
// Does NOT: ask the questions or draw the cards (Board.tsx); the order is by buttons, there is no drag.
// Owner layer: renderer/pages/analyses. Why: one command = one undo, and a ready question added here is kept in the same step.
// Covering test: test/analyses-board.test.ts.
import { useState } from 'react';
import { BOARD_MAX } from '../../../../core/analytics/saved';
import { Button, Dialog, Switch } from '../../../shared/ui';
import { useStore } from '../../../shared/model';
import { boardCommand, draftOf, dropCard, moveCard, setWide, type DraftCard } from '../model/boardDraft';
import { BoardAdd } from './BoardAdd';

function CardRow({
  c,
  i,
  n,
  set,
}: {
  c: DraftCard;
  i: number;
  n: number;
  set: (f: (l: DraftCard[]) => DraftCard[]) => void;
}) {
  return (
    <li className="an__brow" data-draft={c.id}>
      <span className="an__brow-name">{c.name}</span>
      <Button
        variant="ghost"
        size="sm"
        aria-label={'Πάνω: ' + c.name}
        disabled={i === 0}
        onClick={() => set((l) => moveCard(l, i, -1))}
      >
        ▲
      </Button>
      <Button
        variant="ghost"
        size="sm"
        aria-label={'Κάτω: ' + c.name}
        disabled={i === n - 1}
        onClick={() => set((l) => moveCard(l, i, 1))}
      >
        ▼
      </Button>
      <Switch checked={c.wide} label={'Φαρδιά: ' + c.name} onChange={(w) => set((l) => setWide(l, i, w))}>
        Φαρδιά
      </Switch>
      <Button variant="ghost" size="sm" aria-label={'Βγάλε: ' + c.name} onClick={() => set((l) => dropCard(l, i))}>
        ×
      </Button>
    </li>
  );
}

/** The dialog; `onClose` closes it (also after a save). */
export function BoardDialog({ onClose }: { onClose: () => void }) {
  const { state, run, today } = useStore();
  const kept = state.analyses ?? [];
  const [list, set] = useState<DraftCard[]>(() => draftOf(kept));
  const save = async () => {
    onClose();
    await run(boardCommand(list, today));
  };
  return (
    <Dialog
      title="Άλλαξε τις κάρτες"
      size="xl"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={save}>Αποθήκευση</Button>
        </>
      }
    >
      <div className="an__bdlg">
        <section aria-label="Στον πίνακα">
          <h3 className="an__rpart-title">
            Στον πίνακα ({list.length}/{BOARD_MAX})
          </h3>
          {list.length === 0 && <p className="an__note">Καμία κάρτα ακόμα.</p>}
          <ol className="an__brows">
            {list.map((c, i) => (
              <CardRow key={c.id} c={c} i={i} n={list.length} set={(f) => set(f)} />
            ))}
          </ol>
          <p className="an__note">{BOARD_MAX} το πολύ.</p>
        </section>
        <BoardAdd kept={kept} list={list} set={set} />
      </div>
    </Dialog>
  );
}
