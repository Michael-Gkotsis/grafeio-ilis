// The card «Προς τη Μονάδα» (or «Προς την Ταξιαρχία») of «Σήμερα»: the last package sent and the button to send.
// Purpose: `ToParentCard`; drawn only when the office has a parent.
// Does NOT: write the package (features/org-send does).
// Owner layer: renderer/pages/today. Why: Office levels PR 1.3.
// Covering test: test/levels-screens.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import type { OrgFile } from '../../../../core/org';
import { sendButton, toParentTitle } from '../../../features/org-send';
import { Button, Card } from '../../../shared/ui';
import { sentLine } from '../model/orgTask';

/** The card; `onSend` opens the question «Πού;». */
export function ToParentCard({
  org,
  sentAt,
  today,
  onSend,
}: {
  org: OrgFile;
  sentAt?: string;
  today: ISODate;
  onSend: () => void;
}) {
  const parent = org.parent;
  if (!parent) return null;
  return (
    <Card title={toParentTitle(parent.level)} actions={<Button onClick={onSend}>{sendButton(parent.level)}</Button>}>
      <p style={{ margin: 0 }}>{parent.name || 'Γραφείο χωρίς όνομα'}</p>
      <span className="field__help">{sentLine(sentAt, today)}</span>
    </Card>
  );
}
