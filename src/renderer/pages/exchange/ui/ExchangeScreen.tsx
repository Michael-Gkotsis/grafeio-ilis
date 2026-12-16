// Screen «Ανταλλαγή»: the offices above and below, when their packages came, and the buttons to take and send.
// Purpose: `ExchangeScreen`; the table of offices (ui/OfficeTable.tsx), the lines after a take, the note about the next package
//   (L2.8), and the card «Κοινός φάκελος».
// Does NOT: hold state (model/useExchange.ts), write packages (features/org-send) or decide the words (model/view.ts).
// Owner layer: renderer/pages/exchange. Why: Phase 1 of the office levels: the company sends, the unit takes.
// Covering test: test/levels-screens.test.ts.
import { useState } from 'react';
import { SendDialog, exchangeReadOnly, levelNoun } from '../../../features/org-send';
import { Button, NextStep, PageHeader } from '../../../shared/ui';
import { isMainDesk, nextNote } from '../../../../core/org';
import { exchangeLines } from '../model/view';
import { useExchange } from '../model/useExchange';
import { FolderCard } from './FolderCard';
import { OfficeTable } from './OfficeTable';
import { TakeLines } from './TakeLines';

/** «Ανταλλαγή»: shown in the menu only when the office has a parent or children. */
export function ExchangeScreen() {
  const { org, rows, next, took, closeTook, busy, take, answer, pickFolder, clearFolder } = useExchange();
  const [sending, setSending] = useState(false);
  if (!org) return <PageHeader title="Ανταλλαγή" sub="Φορτώνει…" />;
  if (!isMainDesk(org))
    // a desk that is not the main one neither sends nor takes: main refuses both (L3.1a); L3.3 adds the desk exchange here
    return (
      <div className="ex">
        <PageHeader title="Ανταλλαγή" sub="Αυτός ο υπολογιστής είναι γραφείο του γραφείου σου." />
        <NextStep tone="info" title={exchangeReadOnly(org)} />
      </div>
    );
  const lines = exchangeLines(org, rows, next);
  const parent = org.parent;
  return (
    <div className="ex">
      <PageHeader
        title="Ανταλλαγή"
        sub={
          parent
            ? 'Στέλνεις στο γραφείο «' +
              (parent.name || levelNoun(parent.level)) +
              '»' +
              (org.children.length ? ' και παίρνεις από όσα είναι κάτω από εσένα.' : '.')
            : 'Παίρνεις τα πακέτα από τα γραφεία που είναι κάτω από εσένα.'
        }
      >
        <Button variant="outline" disabled={busy} onClick={() => take('file')}>
          Φέρε από αρχείο…
        </Button>
        <Button disabled={busy} onClick={() => take('usb')}>
          Πάρε από USB
        </Button>
      </PageHeader>
      {took && <TakeLines lines={took.lines} hint={took.hint} onClose={closeTook} />}
      <OfficeTable
        lines={lines}
        wentFirst={!org.children.length}
        onSend={() => setSending(true)}
        onAnswer={answer}
      />
      {parent && next && <NextStep tone="info" title={nextNote(next, parent.level)} />}
      <FolderCard folder={org.folder} hasChildren={!!org.children.length} onPick={pickFolder} onClear={clearFolder} />
      {sending && <SendDialog org={org} onClose={() => setSending(false)} />}
    </div>
  );
}
