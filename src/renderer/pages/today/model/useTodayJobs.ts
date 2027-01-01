// The jobs of the day and the done lines: what «Οι δουλειές της μέρας» draws.
//
// Purpose: `useTodayJobs` reads what the job makers need and runs them (`todayJobs`, `todayDone`).
// Does NOT: draw anything (ui/TodayScreen.tsx and ui/OwnJobs.tsx do).
// Owner layer: renderer/pages/today. Why: «Σήμερα» of an office and the own jobs on the total of all offices are the same list.
// Covering test: test/screens-main.test.ts, test/higher-office-today.test.ts.
import { useState } from 'react';
import { ordersInRows } from '../../../widgets/orders-in';
import { proposalRows } from '../../../widgets/proposals';
import { useSourceStatus } from '../../../widgets/sources-alert';
import { useClashes, useOrg, useOtherPapers, useReadOnly, useRoundState } from '../../../shared/model';
import { hasDesks, hasTree, isMainDesk } from '../../../../core/org';
import { loggedMade } from '../../../../core/forms/paperLog';
import { newestMade } from '../../../../core/forms/madeDays';
import { childDone } from './readOnly';
import { todayDone } from './done';
import { todayJobs } from './jobs';
import { sendOrgOf } from './orgTask';
import { donePaper } from './paperTasks';
import { useDeskFull } from './useDeskFull';
import { useOrgNext } from './useOrgNext';
import { useToday } from './useToday';

/** The data of «Σήμερα» with its jobs, its done lines and the «send the package» card. */
export function useTodayJobs() {
  const t = useToday();
  const { org: ownOrg, sentAt } = useOrg();
  // a child office shown read only: the own «send to parent» card and job are not its business
  const ro = useReadOnly();
  const org = sendOrgOf(ownOrg, ro);
  const [sending, setSending] = useState(false);
  const orgNext = useOrgNext(!!org?.parent, sentAt);
  // L3.6: only the main desk of an office with offices below asks, after the first paint; a copy and a company never do
  const clashes = useClashes(!ro && !!ownOrg && isMainDesk(ownOrg) && ownOrg.children.length > 0, t.today, ownOrg);
  const deskFull = useDeskFull(!ro && !!ownOrg && hasDesks(ownOrg) && !isMainDesk(ownOrg));
  const { state, today, tomorrow, boot, nav, usb, due } = t;
  // only a PC with a shared folder and someone to exchange with asks
  const round = useRoundState(!ro && !!ownOrg?.folder && (hasDesks(ownOrg) || hasTree(ownOrg)), ownOrg);
  const status = useSourceStatus();
  const made = status.forms;
  const others = useOtherPapers(); // empty with no desks and in a copy
  // What must be done today and what merely ends. Order: what is needed now, then by the hour (TodayJobs sorts)
  const tasks = todayJobs({
    t,
    ro,
    ownOrg,
    org,
    sentAt,
    clashes,
    deskFull,
    round,
    props: proposalRows(state, ro ? null : ownOrg), // L3.4: only with desks, only the own office
    fromAbove: ro ? [] : ordersInRows(state), // L3.5b: lines of the orders from the office above
    made,
    others,
    madeDays: others.length ? loggedMade(newestMade(status.madeDays, boot.madeDays), state.paperLog) : status.madeDays,
    send: () => setSending(true),
  });
  const done = childDone(
    ro,
    todayDone({
      state,
      today,
      tomorrow,
      paper: donePaper(made, tomorrow, others),
      lastUsb: boot.lastUsb ?? undefined,
      usbIsDue: due,
      nav,
      usb,
    }),
  );
  return { t, ownOrg, sentAt, ro, org, orgNext, tasks, done, sending, setSending };
}
