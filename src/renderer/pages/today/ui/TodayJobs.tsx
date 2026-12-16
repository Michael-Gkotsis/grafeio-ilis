// «Οι δουλειές της μέρας»: one row per open job in the order of the hour, the done ones folded in one line.
// Purpose: `TodayJobs` draws the open jobs (the hour they are needed, the words, ONE button) and «Έγιναν N ▾», which opens
//   the done lines (UX v2, Michael 8/12 M-04).
// Does NOT: decide what is a job (model/), sort (model/jobOrder.ts) or hold state beyond the fold of the done lines.
// Owner layer: renderer/pages/today. Why: the old card numbered every job and showed «Θέλει εσένα» on each one.
// Covering test: test/screens-main.test.ts (HTML snapshot), test/pr29-today-jobs.test.ts.
import { Button, Card, Icon } from '../../../shared/ui';
import type { ISODate } from '../../../../shared/dates';
import { dueLabel, sortJobs } from '../model/jobOrder';
import { doneTitle, wantsYouText, type TodayDone } from '../model/done';
import type { TodayTask } from '../model/view';

/** Props of `TodayJobs`. */
export interface TodayJobsProps {
  tasks: TodayTask[];
  done: TodayDone[];
  today: ISODate;
}

/** The tint and stripe of a job that is an end (PE.1): its colour step, red for what ended and wants an answer. */
const endClass = (t: TodayTask): string | undefined =>
  t.key === 'endsLate' ? 'tasks__end tasks__end--late' : t.step ? 'tasks__end tasks__end--s' + t.step : undefined;

/** The card «Οι δουλειές της μέρας». */
export function TodayJobs({ tasks, done, today }: TodayJobsProps) {
  const open = sortJobs(tasks, today);
  return (
    <Card
      flush={true}
      title="Οι δουλειές της μέρας"
      actions={<span className="card__meta">{wantsYouText(open.length, done.length)}</span>}
    >
      {open.length || done.length ? (
        <ol className="tasks">
          {open.map((t, i) => (
            <li key={t.key} className={endClass(t)}>
              <span className={'tasks__at' + (dueLabel(t.due, today) ? '' : ' tasks__at--now')}>
                {dueLabel(t.due, today) || 'Τώρα'}
              </span>
              <div>
                <b>{t.title}</b>
                <small className={t.urgent ? 'txt-bad' : undefined}>{t.sub}</small>
              </div>
              {t.btn && (
                <Button variant={i === 0 ? 'default' : 'outline'} onClick={t.fn}>
                  {t.btn}
                </Button>
              )}
            </li>
          ))}
          {done.length > 0 && (
            <li className="tasks__fold">
              <details>
                <summary>{doneTitle(done.length)}</summary>
                <ul className="tasks__donelist">
                  {done.map((d) => (
                    <li key={d.key} className="tasks__done">
                      <span className="tasks__n tasks__n--ok" aria-hidden="true">
                        {Icon.check}
                      </span>
                      <div>
                        <b>{d.title}</b>
                        <small>{d.sub}</small>
                      </div>
                      <Button variant="ghost" onClick={d.fn}>
                        {d.btn}
                      </Button>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          )}
        </ol>
      ) : (
        <div className="empty">Όλα εντάξει. Τίποτα δεν περιμένει από σένα αυτή τη στιγμή.</div>
      )}
    </Card>
  );
}
