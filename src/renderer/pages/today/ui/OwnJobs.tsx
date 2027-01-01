// The jobs of the OWN office on «Σήμερα» of all offices, above the table of the offices.
//
// Purpose: `OwnJobs`: the same job list as «Σήμερα», the card «Προς τη …» whenever there is an office above, the
//   proposals and the orders from above, and what must show at the start of a run (a restore, data in the profile).
// Does NOT: show the soldiers' cards of «Σήμερα» or the widgets of a stored page (only its switched-off job kinds), or the offices below (pages/unit-today does). It is drawn in the own
//   store: app/OwnToday.tsx gives it a scope and a navigation of the own office.
// Owner layer: renderer/pages/today. Why: a higher office starts on the total, so its own work must be there.
// Covering test: test/higher-office-today.test.ts.
import { DayFormsDialog } from '../../../features/day-forms';
import { SendDialog } from '../../../features/org-send';
import { RestoredNote } from '../../../features/restore-backup';
import { ClashCard } from '../../../widgets/desk-clash';
import { OrdersInCard } from '../../../widgets/orders-in';
import { ProposalsCard } from '../../../widgets/proposals';
import { SourcesAlert } from '../../../widgets/sources-alert';
import { isShown } from '../../../shared/lib/shown';
import { readTodayPage } from '../../../../core/today/readPage';
import { hiddenUrgent, splitJobs } from '../model/layout';
import { useTodayJobs } from '../model/useTodayJobs';
import type { TodayTask } from '../model/view';
import { DataFallbackAlert } from './DataFallbackAlert';
import { hiddenLine } from './HiddenJobs';
import { TodayJobs } from './TodayJobs';
import { ToParentCard } from './ToParentCard';

/** `extra` = jobs of the total (app/OwnToday.tsx); they hold the own office's ends of today, so that job leaves. */
export function OwnJobs({ extra }: { extra?: TodayTask[] }) {
  const { t, org, sentAt, orgNext, tasks, done, sending, setSending } = useTodayJobs();
  const { state, today, boot, forms, setForms } = t;
  const all = extra?.length ? [...extra, ...tasks.filter((x) => x.key !== 'endsToday')] : tasks;
  // only the switched-off job kinds of a stored page apply here, not its widgets
  const page = readTodayPage(state.settings.todayPage);
  const jobs = splitJobs(all, page).shown;
  return (
    <div className="today__own">
      {boot.dataFallback && <DataFallbackAlert dir={boot.dataDir} />}
      <RestoredNote from={boot.restoredFrom} />
      <SourcesAlert />
      <ClashCard />
      {hiddenLine(hiddenUrgent(all, page, true), today)}
      <TodayJobs tasks={jobs} done={splitJobs(done, page).shown} today={today} />
      <ProposalsCard />
      <OrdersInCard />
      {org?.parent && isShown(state.settings, 'exchange') && (
        <ToParentCard org={org} sentAt={sentAt} today={today} next={orgNext} onSend={() => setSending(true)} />
      )}
      {forms && <DayFormsDialog onClose={() => setForms(false)} />}
      {sending && org && <SendDialog org={org} onClose={() => setSending(false)} />}
    </div>
  );
}
