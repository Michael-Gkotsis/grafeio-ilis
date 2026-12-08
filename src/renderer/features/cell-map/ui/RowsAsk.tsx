// The question before the rows of a service that still has seats are deleted («Γραμμές του εντύπου»).
//
// Purpose: `RowsAsk` says «Η ΚΑΨΙΜΙ έχει θέσεις ως 14/01.» and offers «Κρύψε τις γραμμές μόνο τις μέρες που δεν έχει θέσεις»
//   (the change `hide`, recommended) or «Σβήσ' τες για όλες τις μέρες» (the change `del`), or «Άκυρο».
// Does NOT: decide which services still run (core/excel-in/cellMapHide.ts) or change the draft (model/useRows.ts).
// Owner layer: renderer/features/cell-map.
// Why: the unit's form has one map for every day: a delete is gone for the days before the service stops too (sim P-200).
// Covering test: test/cell-map-hide-screen.test.ts.
import { aheadText, type AheadSvc } from '../../../../core/excel-in/cellMapEdit';
import { Alert, Button } from '../../../shared/ui';

/** Only one service can take the `hide` change: it has one `svc`. */
const ONE_AT_A_TIME = 'Διάλεξε τις γραμμές μιας υπηρεσίας τη φορά';

/**
 * @param list the services of the rows that still have seats (never empty)
 * @param onHide the answer «Κρύψε…» for the service
 * @param onDelete the answer «Σβήσ' τες…»
 */
export function RowsAsk(props: {
  list: AheadSvc[];
  busy: boolean;
  onHide(svc: AheadSvc): void;
  onDelete(): void;
  onCancel(): void;
}) {
  const { list, busy } = props;
  return (
    <Alert tone="warn">
      <span>{list.map(aheadText).join(' ')}</span>
      <Button
        size="sm"
        disabled={busy || list.length !== 1}
        why={busy ? undefined : list.length !== 1 ? ONE_AT_A_TIME : undefined}
        onClick={() => props.onHide(list[0])}
      >
        Κρύψε τις γραμμές μόνο τις μέρες που δεν έχει θέσεις
      </Button>
      <Button size="sm" variant="outline" disabled={busy} onClick={props.onDelete}>
        Σβήσ' τες για όλες τις μέρες
      </Button>
      <Button size="sm" variant="ghost" onClick={props.onCancel}>
        Άκυρο
      </Button>
    </Alert>
  );
}
