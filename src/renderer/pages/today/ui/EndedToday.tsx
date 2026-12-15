// «Τέλος άδειας σήμερα: N»: the men whose leave ended today, with «Γύρισε» and «Δεν γύρισε…» on each.
// Purpose: `EndedToday` asks «did they all come back?» after the hour a leave ended (PR 3.1, P-136, Q4).
//   «Γύρισε» = nothing to do (remembered for today); «Δεν γύρισε…» = the declaration of «Αδικαιολόγητη απουσία» from that hour.
// Does NOT: change the count of the present (it stays automatic) or write a status by itself.
// Owner layer: renderer/pages/today. Why: the app counted all 26 men present, also the two who did not come back.
// Covering test: test/pr31-returns-core.test.ts.
import { useMemo } from 'react';
import { RkName } from '../../../entities/person';
import { useNowMin } from '../../../shared/lib/clock';
import { usePrefs } from '../../../shared/lib/prefs';
import { Writable, useNav, useStore } from '../../../shared/model';
import { Button, Card } from '../../../shared/ui';
import { endedToday, notBackParams, seenAdd, seenIds } from '../model/endedToday';

/** The card; nothing at all when no leave ended today without an answer. */
export function EndedToday() {
  const { state, today } = useStore();
  const nav = useNav();
  const nowM = useNowMin();
  const { prefs, set } = usePrefs();
  const seen = useMemo(() => seenIds(prefs.endSeen, today), [prefs.endSeen, today]);
  const rows = useMemo(() => endedToday(state, today, nowM, seen), [state, today, nowM, seen]);
  if (!rows.length) return null;
  const came = (ids: string[]) => set('endSeen', seenAdd(prefs.endSeen, today, ids));
  return (
    <Card
      flush={true}
      title={'Τέλος άδειας σήμερα: ' + rows.length}
      actions={
        <Writable>
          <Button size="sm" variant="outline" onClick={() => came(rows.map((r) => r.st.id))}>
            Γύρισαν όλοι
          </Button>
        </Writable>
      }
    >
      <ul className="rows">
        {rows.map((r) => (
          <li key={r.st.id}>
            <RkName p={r.p} /> <span className="muted">τέλος άδειας {r.at}</span>
            <Writable>
              <Button size="sm" variant="ghost" onClick={() => came([r.st.id])}>
                Γύρισε
              </Button>
              <Button size="sm" variant="ghost" onClick={() => nav.declare(notBackParams(r, today))}>
                Δεν γύρισε…
              </Button>
            </Writable>
          </li>
        ))}
      </ul>
    </Card>
  );
}
