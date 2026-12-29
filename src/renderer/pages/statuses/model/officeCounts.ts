// What the office buttons of a status page count for each office.
//
// Purpose: `statusOfficeCounts` (the page, the «Στρατιώτες / Στελέχη / Όλοι» choice and the minute → the count).
// Does NOT: list or draw anything.
// Owner layer: renderer/pages/statuses. Why: the number on a button is the number of the tile «Όλα» (or, for «Αιτήσεις»,
//   of the tab) of that office, so it is made from the same rows.
// Covering test: test/office-row.test.ts.
import type { ISODate } from '../../../../shared/dates';
import { personMap } from '../../../../shared/rules';
import { reqWaiting } from '../../../shared/lib/reqWaiting';
import { countBy, type CountOffices } from '../../../widgets/office-row';
import type { StatusTab } from './view';
import { pageItems, type StatusWho } from './whoView';

export const statusOfficeCounts =
  (tab: StatusTab, who: StatusWho, today: ISODate, now: number): CountOffices =>
  (state) => {
    const pm = personMap(state.people);
    if (tab === 'req')
      return countBy(
        state,
        reqWaiting(state.requests).flatMap((r) => (pm.get(r.pid)?.active ? [r.pid] : [])),
      );
    const items = pageItems(state, pm, tab, today, now).filter(
      (it) => it.now && (who === 'all' || (who === 'c') === (it.who === 'c')),
    );
    return countBy(
      state,
      items.flatMap((it) => (it.who === 's' ? [it.pid!] : [])),
      items.flatMap((it) => (it.who === 'c' ? [it.cid!] : [])),
    );
  };
