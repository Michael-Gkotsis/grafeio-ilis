// The question before an old «Αναίρεση» (top bar button and Ctrl+Z).
// Purpose: `useUndoAsk` gives `undoAsk()` (undo now, or open the question) and the dialog to draw.
// Does NOT: decide when to ask (undoAsk.ts), bind the key (useShortcuts.ts) or change the toast «Αναίρεση» (it calls `undo(id)`).
// Owner layer: renderer/app. Why: P-203 (sim Report 3); no redo exists, so the question names the action and says so.
// Covering test: test/undo-ask.test.ts, test/shell-nav.test.ts.
import { useCallback, useState } from 'react';
import type { AuditEntry } from '../../shared/domain';
import { useNowMin } from '../clock';
import { Button, Dialog } from '../shared/ui';
import { undoQuestion, type UndoQuestion } from './undoAsk';
import { useStore } from './store';

/** @param lastUndo - the action an undo would take back (`useShellInfo`) */
export function useUndoAsk(lastUndo: AuditEntry | undefined) {
  const { today, undo } = useStore();
  const nowMin = useNowMin();
  const [q, setQ] = useState<UndoQuestion | null>(null);
  const undoAsk = useCallback(async () => {
    if (q) return; // the question is open: a held Ctrl+Z must not undo behind it
    const ask = lastUndo ? undoQuestion(lastUndo, today, nowMin) : null;
    if (ask) setQ(ask);
    else await undo();
  }, [q, lastUndo, today, nowMin, undo]);
  const dialog = q && (
    <Dialog
      role="alertdialog"
      title={q.title}
      onClose={() => setQ(null)}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={() => setQ(null)}>
            Όχι
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              setQ(null);
              void undo();
            }}
          >
            Αναίρεση
          </Button>
        </>
      }
    >
      <p>{q.text}</p>
    </Dialog>
  );
  return { undoAsk, dialog };
}
