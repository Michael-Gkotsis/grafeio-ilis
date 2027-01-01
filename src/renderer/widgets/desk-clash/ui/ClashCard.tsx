// The card «Δύο γραφεία άλλαξαν το ίδιο» of «Σήμερα» (improvement 1).
//
// Purpose: `ClashCard`: what two desks changed, the value in force and the covered one, «Βάλε του …» (`clashTake`) and
//   «Εντάξει» (`clashSeen`).
// Does NOT: draw in an office with one desk, in a read-only office or with nothing unseen.
// Owner layer: renderer/widgets/desk-clash.
// Covering test: test/levels-desk-clash-ui.test.ts.
import { useOrg, useReadOnly, useStore } from '../../../shared/model';
import { Button, Card } from '../../../shared/ui';
import { clashRows } from '../model/view';

export function ClashCard() {
  const { state, run } = useStore();
  const { org } = useOrg();
  const ro = useReadOnly();
  const rows = clashRows(state, ro ? null : org);
  if (!rows.length) return null;
  return (
    <div className="deskclash">
      <Card title={`Δύο γραφεία άλλαξαν το ίδιο (${rows.length})`}>
        <ul className="deskclash__list">
          {rows.map((r) => (
            <li className="deskclash__row" key={r.id}>
              <div>
                <b>{r.kind}</b>
                <small>{r.what}</small>
              </div>
              <div>
                <b>Ισχύει: {r.win}</b>
                <small>{r.winDesk}</small>
              </div>
              <div>
                <span>{r.lose}</span>
                <small>{r.loseDesk}</small>
              </div>
              <div className="deskclash__btns">
                {r.take && (
                  <Button variant="outline" onClick={() => void run({ t: 'clashTake', id: r.id })}>
                    {r.take}
                  </Button>
                )}
                <Button variant="outline" onClick={() => void run({ t: 'clashSeen', id: r.id }, false)}>
                  Εντάξει
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
