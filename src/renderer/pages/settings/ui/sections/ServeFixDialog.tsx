// The window «Θητεία 8 μηνών»: which of the men with 8 months serve 9 (ν. 5265/2026, άρθρο 246).
// Purpose: `ServeFixDialog`: the men with 8 months, all ticked; «Βάλε 9 μήνες» runs ONE `setServe` (one undo).
// Does NOT: know who has the reduced service (the clerk unticks him) or count the discharge (core/leaves).
// Owner layer: renderer/pages/settings.
// Why: an older version of the app gave 8 months to every new man of a border unit; 8 is right only for a reduced service.
// Covering test: test/fek-numbers-ui.test.ts.
import { useState } from 'react';
import { roomName } from '../../../../../core/model/roomNames';
import { useStore } from '../../../../shared/model';
import { Button, Dialog } from '../../../../shared/ui';
import { eightMonths } from '../../model/borderView';
import { toggleMan } from '../../model/essoStay';

/** The window. */
export function ServeFixDialog({ onClose }: { onClose: () => void }) {
  const { state, run } = useStore();
  const men = eightMonths(state.people);
  const [on, setOn] = useState<ReadonlySet<number>>(() => new Set(men.map((p) => p.id)));
  const pids = men.filter((p) => on.has(p.id)).map((p) => p.id);
  const save = async () => {
    if (await run({ t: 'setServe', pids, serve: 9 })) onClose();
  };
  return (
    <Dialog
      title="Στρατιώτες με θητεία 8 μηνών"
      description="Βγάλε το τικ από όσους έχουν μειωμένη θητεία: αυτοί μένουν στους 8 μήνες."
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!pids.length} why={pids.length ? undefined : 'Διάλεξε στρατιώτες'} onClick={save}>
            Βάλε 9 μήνες σε {pids.length}
          </Button>
        </>
      }
    >
      <ul className="essostay__list">
        {men.map((p) => (
          <li key={p.id}>
            <label className="essostay__row">
              <input
                type="checkbox"
                className="ui-check"
                checked={on.has(p.id)}
                onChange={() => setOn(toggleMan(on as Set<number>, p.id))}
              />
              <span>
                {p.rank} {p.last} {p.first}
              </span>
              <span className="essostay__what">{p.room == null ? '' : roomName(state.settings, p.room)}</span>
            </label>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
