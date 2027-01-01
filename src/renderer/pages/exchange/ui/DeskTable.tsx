// The block «Γραφεία του γραφείου» of «Ανταλλαγή»: one row for each desk and the buttons of the exchange between desks (L3.3c).
// Purpose: `DeskTable` draws the rows from `deskRowsOf`, «Ανταλλαγή τώρα» (shared folder) and «Με USB…».
// Does NOT: call the api (model/useDesks.ts) or decide the words (model/deskView.ts).
// Owner layer: renderer/pages/exchange. Covering test: test/levels-desk-screens.test.ts.
import { Button, Card } from '../../../shared/ui';
import type { DeskRowView } from '../model/deskView';

/** The rows; `reason` = why the folder button is off (null = on). */
export function DeskTable({
  rows,
  reason,
  busy,
  onFolder,
  onUsb,
}: {
  rows: DeskRowView[];
  reason: string | null;
  busy: boolean;
  onFolder: () => void;
  onUsb: () => void;
}) {
  return (
    <Card
      title="Γραφεία του γραφείου"
      actions={
        <>
          <Button size="sm" variant="outline" disabled={busy} onClick={onUsb}>
            Με USB…
          </Button>
          <Button size="sm" disabled={busy || !!reason} data-tip={reason ?? undefined} onClick={onFolder}>
            Ανταλλαγή τώρα
          </Button>
        </>
      }
    >
      {reason && <span className="field__help">{reason}</span>}
      <ul className="ex-list">
        {rows.map((r) => (
          <li key={r.id} className="ex-desk">
            <span className="ex-row__name">
              <b>{r.name}</b>
              <small>{[r.mark, r.areas].filter(Boolean).join(' · ')}</small>
            </span>
            <span>{r.came && 'Ήρθε τελευταίο: ' + r.came}</span>
            <span>{r.went && 'Έφυγε τελευταίο: ' + r.went}</span>
            <span>
              {r.data && r.waits === '—' ? '' : r.waits}
              {r.data && <span className={r.differs ? 'ex-desk__data ex-desk__full' : 'ex-desk__data'}>{r.data}</span>}
            </span>
            {r.old && <b className="ex-desk__full">Παλιά έκδοση</b>}
            {r.needFull && <b className="ex-desk__full">Θέλει πλήρη βάση</b>}
            {r.note && <small className="ex-desk__note">{r.note}</small>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
