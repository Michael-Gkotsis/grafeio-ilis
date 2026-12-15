// The card «Προς τη Μονάδα» (or «Προς την Ταξιαρχία») of «Σήμερα»: the last package sent and the button to send.
// Purpose: `ToParentCard`; drawn only when the office has a parent.
// Does NOT: write the package (features/org-send does).
// Owner layer: renderer/pages/today. Why: Office levels PR 1.3.
// Covering test: test/levels-screens.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import type { NextPack, OrgFile } from '../../../../core/org';
import { sendButton, toParentTitle } from '../../../features/org-send';
import { Badge, Button, Card } from '../../../shared/ui';
import { cardWords } from '../model/orgTask';

/** The card; `onSend` opens the question «Πού;». */
export function ToParentCard({
  org,
  sentAt,
  today,
  next,
  onSend,
}: {
  org: OrgFile;
  sentAt?: string;
  today: ISODate;
  /** `orgNext`, read after the first paint; null while it loads. */
  next: NextPack | null;
  onSend: () => void;
}) {
  const parent = org.parent;
  if (!parent) return null;
  const words = cardWords(org, next, sentAt, today);
  return (
    <Card title={toParentTitle(parent.level)} actions={<Button onClick={onSend}>{sendButton(parent.level)}</Button>}>
      <p style={{ margin: 0 }}>{parent.name || 'Γραφείο χωρίς όνομα'}</p>
      <p>{words.line}</p>
      {words.last && (
        <span className="field__help">
          {words.last.text} {words.last.chip && <Badge tone={words.last.chip.tone}>{words.last.chip.text}</Badge>}
        </span>
      )}
    </Card>
  );
}
