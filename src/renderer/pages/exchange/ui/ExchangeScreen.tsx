// Screen «Ανταλλαγή»: the offices above and below, when their packages came, and the buttons to take and send.
// Purpose: `ExchangeScreen`; a table with one row per office (the office above has «Στείλε…», the offices below show
//   «Ήρθε τελευταίο»), and the card «Κοινός φάκελος».
// Does NOT: hold state (model/useExchange.ts), write packages (features/org-send) or decide the words (model/view.ts).
// Owner layer: renderer/pages/exchange. Why: Phase 1 of the office levels: the company sends, the unit takes.
// Covering test: test/levels-screens.test.ts.
import { useState } from 'react';
import { SendDialog, levelNoun } from '../../../features/org-send';
import { Badge, Button, Card, PageHeader } from '../../../shared/ui';
import { exchangeLines, gotText, type ExLine } from '../model/view';
import { useExchange } from '../model/useExchange';
import { FolderCard } from './FolderCard';

const gotTone = (l: ExLine): string | undefined =>
  l.got.kind === 'ok' ? 'ok' : l.got.kind === 'late' ? 'warn' : l.got.kind === 'never' ? 'bad' : undefined;

/** The table of offices. */
function OfficeTable({ lines, onSend }: { lines: ExLine[]; onSend: () => void }) {
  return (
    <Card flush={true} title="Γραφεία">
      <ul className="ex-list">
        <li className="ex-row ex-row--head" aria-hidden="true">
          <span>Γραφείο</span>
          <span>Ήρθε τελευταίο</span>
          <span />
        </li>
        {lines.map((l) => (
          <li key={l.id} className="ex-row">
            <span className="ex-row__name">
              <b>{l.name || 'Γραφείο χωρίς όνομα'}</b>
              <small>{levelNoun(l.level) + (l.up ? ' · πάνω από εσένα' : ' · κάτω από εσένα')}</small>
            </span>
            <span className="ex-row__got">
              {gotTone(l) ? <Badge tone={gotTone(l)}>{gotText(l.got)}</Badge> : gotText(l.got)}
            </span>
            <span className="ex-row__act">
              {l.up && (
                <Button size="sm" variant="outline" onClick={onSend}>
                  Στείλε…
                </Button>
              )}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** «Ανταλλαγή»: shown in the menu only when the office has a parent or children. */
export function ExchangeScreen() {
  const { org, rows, busy, take, pickFolder, clearFolder } = useExchange();
  const [sending, setSending] = useState(false);
  if (!org) return <PageHeader title="Ανταλλαγή" sub="Φορτώνει…" />;
  const lines = exchangeLines(org, rows);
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
      <OfficeTable lines={lines} onSend={() => setSending(true)} />
      <FolderCard folder={org.folder} onPick={pickFolder} onClear={clearFolder} />
      {sending && <SendDialog org={org} onClose={() => setSending(false)} />}
    </div>
  );
}
