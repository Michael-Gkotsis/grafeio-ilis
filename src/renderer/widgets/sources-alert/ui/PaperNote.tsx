// The state of a paper as one line: «Βγήκε 07:35», «Τυπώθηκε 07:35» or the orange «Άλλαξε μετά την εκτύπωση».
// Purpose: `PaperNote` for the duty screen and the ΗΚΑΙ screen; `PaperBadge` for lists. Same words everywhere
//   (core/forms/paperState.ts). A changed paper has «Τύπωσε ξανά», which opens the print window of the made file.
// Does NOT: write a file or decide the state. Draws nothing for a paper that was not made (the screens that need that
//   word use `PaperBadge`).
// Owner layer: renderer/widgets/sources-alert. Why: P-076 P-097: after a change the printed paper was old and no screen said it.
// Covering test: test/pr28-paper-screens.test.ts.
import { Alert, Badge, Button } from '../../../shared/ui';
import { usePaper } from '../model/usePaper';
import type { ExportKind } from '../../../../shared/api';

/** The line above a screen; `name` is the paper in words («Βγήκε Excel για αυτή τη μέρα»). */
export function PaperNote({ kind, date }: { kind: ExportKind; date: string }) {
  const { rec, state } = usePaper(kind, date);
  if (!rec || state.mark === 'none') return null;
  return (
    <Alert tone={state.tone === 'warn' ? 'warn' : 'info'}>
      <span className="paper-note">
        <b>{state.text}</b>
        {state.mark === 'made' && " · Αν αλλάξεις κάτι, βγάλ' το ξανά."}
        {state.mark === 'changed' && !rec.by && ' · Το χαρτί που τύπωσες είναι παλιό.'}
      </span>
      {state.again && (
        <Button size="sm" variant="outline" onClick={() => window.api.printFile(rec.file)}>
          Τύπωσε ξανά
        </Button>
      )}
    </Alert>
  );
}

/** A chip with the state, for the rows of «Έντυπα»; `tone` follows the state (orange = old). */
export function PaperBadge({ kind, date }: { kind: ExportKind; date: string }) {
  const { state } = usePaper(kind, date);
  return <Badge tone={state.tone === 'warn' ? 'warn' : state.tone === 'ok' ? 'ok' : 'outline'}>{state.text}</Badge>;
}
