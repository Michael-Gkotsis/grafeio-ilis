// The «Σήμερα» job «Αύριο N άτομα σε υπηρεσίες της Μονάδας» (L4.5).
//
// Purpose: `aboveTask` makes ONE job when tomorrow some soldiers hold a seat of the unit above; its button opens
//   Υπηρεσίες › Θέσεις on tomorrow, where the card «Από τη Μονάδα» lists them.
// Does NOT: change a seat (the unit does) or show a job when nobody is on such a seat.
// Owner layer: renderer/pages/today. Covering test: test/levels-from-above-ui.test.ts.
import { aboveCount, aboveOn, fromFar } from '../../../../core/duty/fromAbove';
import { tierRow, type Tiered } from '../../../../core/org';
import type { ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import { isShown } from '../../../shared/lib/shown';
import type { Nav } from '../../../shared/model';
import type { TodayTask } from './view';

/** The words of the job for `n` men. */
export const aboveTitle = (n: number, parent?: Tiered, far = false): string =>
  'Αύριο ' +
  n +
  (n === 1 ? ' άτομο' : ' άτομα') +
  ' σε υπηρεσίες ' +
  (far ? 'γραφείων πάνω από εσένα' : tierRow(parent ?? 40).gen);

/** The job, or none when tomorrow has no such man or the screen Υπηρεσίες is hidden. */
export function aboveTask(state: AppState, tomorrow: ISODate, nav: Nav, parent?: Tiered): TodayTask[] {
  if (!isShown(state.settings, 'guard')) return [];
  const { men } = aboveCount(state, tomorrow, tomorrow);
  if (!men) return [];
  const far = fromFar(aboveOn(state, tomorrow)); // L5.6: a seat of an office further up
  return [
    {
      key: 'fromAbove',
      kind: 'offices',
      title: aboveTitle(men, parent, far),
      sub:
        'Τις θέσεις τις ' +
        (far ? 'βάζουν γραφεία πάνω από εσένα' : 'βάζει ' + tierRow(parent ?? 40).the) +
        ' · μετρούν στα σύνολα και στην ανάπαυση',
      btn: 'Δες τες',
      fn: () => nav.go('guard', { guardDate: tomorrow }),
    },
  ];
}
