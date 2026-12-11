// «Μετρά για: 1 | 2»: the small switch on a day with 2+ duties, in the person card and the cadre card.
// Purpose: `OnceToggle` (runs `setDutyOnce` on a click).
// Does NOT: decide which days get a switch (the cards do: days with 2+ duties).
// Owner layer: renderer/features/duty-once. Why: @decision Michael 26/11 (main #414): the answer can change later.
// Covering test: test/duty-once-2611.test.ts.
import { dmy, type ISODate } from '../../../../shared/dates';
import { isOnce } from '../../../../core/duty/dutyOnce';
import { useReadOnly, useStore } from '../../../shared/model';
import { Segmented } from '../../../shared/ui';

/** Props of `OnceToggle`. */
export interface OnceToggleProps {
  date: ISODate;
  /** «Μετρά για 1» key: String(pid) for a soldier, 'c:' + id for a cadre member. */
  who: string;
}

const ITEMS = [
  { value: '1', label: '1', tip: 'Οι 2 υπηρεσίες της μέρας μετρούν για 1' },
  { value: '2', label: '2', tip: 'Κάθε υπηρεσία μετρά' },
];

/** The 1/2 switch of one day of one person. */
export function OnceToggle({ date, who }: OnceToggleProps) {
  const { state, run } = useStore();
  const once = isOnce(state.dutyOnce, date, who);
  // a read-only office keeps the answer, as text: the switch would save (Office levels 1.7)
  if (useReadOnly()) return <b className="num">{once ? '1' : '2'}</b>;
  return (
    <Segmented
      small={true}
      label={'Πόσες υπηρεσίες μετρά η μέρα ' + dmy(date)}
      value={once ? '1' : '2'}
      onChange={(v: string) => run({ t: 'setDutyOnce', date, who, once: v === '1' }, false)}
      items={ITEMS}
    />
  );
}
