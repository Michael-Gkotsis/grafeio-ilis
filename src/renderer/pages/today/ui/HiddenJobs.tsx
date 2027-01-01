// The line «Κρυμμένη δουλειά που βιάζεται» of a page with a stored layout.
//
// Purpose: `hiddenLine` says the first urgent job that the switches or the layout hide, with its own button; more jobs are
//   rows under it.
// Does NOT: decide which jobs those are (model/layout.ts `hiddenUrgent`).
// Owner layer: renderer/pages/today. Covering test: test/today-layout-screen.test.ts.
import { Button, NextStep } from '../../../shared/ui';
import type { ISODate } from '../../../../shared/dates';
import { sortJobs } from '../model/jobOrder';
import type { TodayTask } from '../model/view';

const act = (t: TodayTask, variant: 'default' | 'outline') =>
  t.btn ? (
    <Button variant={variant} onClick={t.fn}>
      {t.btn}
    </Button>
  ) : undefined;

/** Nothing when no hidden job is urgent. */
export function hiddenLine(jobs: readonly TodayTask[], today: ISODate) {
  const [first, ...rest] = sortJobs([...jobs], today);
  if (!first) return null;
  return (
    <NextStep
      tone="warn"
      title={'Κρυμμένη δουλειά που βιάζεται: ' + first.title}
      actions={act(first, 'default')}
      details={
        rest.length ? (
          <ul className="rows">
            {rest.map((t) => (
              <li key={t.key}>
                <span>{t.title}</span>
                {act(t, 'outline')}
              </li>
            ))}
          </ul>
        ) : undefined
      }
    >
      {first.sub || undefined}
    </NextStep>
  );
}
