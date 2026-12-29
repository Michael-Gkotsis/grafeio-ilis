// Κωλυόμενοι (Michael, 24/10): soldiers with a duty that is not ours, and the ΣΤΕΠ admission.
//
// Purpose: `kolView`; also re-exports `soldierCol`, `kolMinus`, `stepOn`, `kolStarted` and the duty columns of svcCol.ts.
// Does NOT: count the form (hkaiCount.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core; imports core/outs through
//   presence.ts.
// Why: The same column rule feeds the ΗΚΑΙ count and the Κωλυόμενοι view, so they add up to the same numbers.
// Covering tests: test/kolyomenoi.test.ts, test/hkai.test.ts.
import type { ISODate } from '../lib/dates';
import { strengthOn } from './indexes';
import { statusesAt } from './presence';
import { hkMin } from './statuses';
import { dutyColsOn, kolMinus, kolStarted, soldierCol, stepOn } from './svcCol';
import { kolColOf, kolColsOf, STEP_COL, stepColOf } from '../model/kol';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import type { Status } from '../model/status';
import { isAway, leaveCol } from '../people/kinds';

export { type DutyCol, dutyColsOn, hasSvcAway, svcAwayIn, kolMinus, kolStarted, soldierCol, stepOn, svcAwayOf } from './svcCol';

/**
 * A row of the κωλυόμενοι view: the person, his status, the ΗΚΑΙ column and whether he is subtracted from the present.
 */
export interface KolRow {
  p: Person;
  st: Status;
  col: string;
  minus: boolean;
}

/**
 * `cols`: all the κωλυόμενοι present soldiers per ΗΚΑΙ column (duty, ΕΥ, penalty, declared κωλυόμενος, ΣΤΕΠ…), the same
 * sum as the ΗΚΑΙ at the same moment; `n` = how many (whoever has hkCol '-' is in no column here nor in the ΗΚΑΙ, but
 * stays in `man` / `minus`). `man`: the declared κωλυόμενοι and the ΣΤΕΠ at that moment (`minus`: they enter their
 * column, `keep`: they just stay present).
 */
export interface KolView {
  cols: Record<string, Person[]>;
  n: number;
  man: KolRow[];
  minus: KolRow[];
  keep: KolRow[];
}

/**
 * Κωλυόμενοι (Michael, 24/10): a declaration of a soldier with a duty that is not ours (e.g. «Υπηρεσία ΣΤΕΠ»): from-to
 * days, optionally with hours (hours.ts: the end is cut by `statusesFrom`, the start time on the first day here). It
 * does not enter our duties (dutyBlock: the auto-fill, «Επόμενος» and the rotation skip him; by hand he enters with a
 * reason); the fairness order does not change. `minus`: subtracted from the present and put in the ΗΚΑΙ in column
 * `hkCol` (or in none, '-'); without `minus` he stays present and outside the ΗΚΑΙ. `noOut`: cuts the out (outBlock).
 * @decision Michael 24/10: κωλυόμενοι.
 */
export function kolView(s: AppState, date: ISODate, at = hkMin(s.rules)): KolView {
  const onDuty = dutyColsOn(s, date);
  const cols: Record<string, Person[]> = {};
  kolColsOf(s.settings.lists).forEach(([k]) => (cols[k] = []));
  const man: KolRow[] = [];
  let n = 0;
  for (const p of strengthOn(s, date)) {
    const ss = statusesAt(s, p.id, date, at);
    if (ss.some((x) => isAway(x, s.settings.lists))) continue; // absent: counts in the absent
    const col = soldierCol(s, ss, onDuty.get(p.id), date, at);
    if (col && cols[col]) {
      cols[col].push(p);
      n++;
    }
    const km = kolMinus(ss, date, at, s.settings.lists),
      sp = km ? undefined : stepOn(ss, date, at);
    const k = km || sp || ss.find((x) => x.type === 'KOL' && kolStarted(x, date, at));
    if (k)
      man.push({
        p,
        st: k,
        col: sp
          ? stepColOf(s.settings.lists, STEP_COL) || ''
          : k.type === 'LEAVE'
            ? leaveCol(k.kind, s.settings.lists)
            : kolColOf(k, s.settings.lists),
        minus: !!(k.minus || sp || k.type === 'LEAVE'),
      });
  }
  return { cols, n, man, minus: man.filter((x) => x.minus), keep: man.filter((x) => !x.minus) };
}
