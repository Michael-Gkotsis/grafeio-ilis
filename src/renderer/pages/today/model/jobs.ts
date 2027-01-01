// The jobs of «Σήμερα» in one list, without those of a closed function.
//
// Purpose: `todayJobs` calls every job maker in the order of the screen.
// Does NOT: hold the rules of a job (each `*Task.ts` does) or sort them (ui/TodayJobs.tsx does).
// Owner layer: renderer/pages/today. Why: moved out of ui/TodayScreen.tsx, which had reached its size limit; one place says
//   which function a job belongs to («Ρυθμίσεις › Λειτουργίες»). Notices about the whole PC (USB, restore) always show.
// Covering test: test/closed-today.test.ts, test/screens-main.test.ts.
import { stoppedOf } from '../../../../core/org';
import { ownsArea, type AsmClash, type OrgFile } from '../../../../core/org';
import { newestMade, type MadeDays } from '../../../../core/forms/madeDays';
import type { PaperRec } from '../../../../core/forms/paperState';
import { fnShown } from '../../../shared/lib/functions';
import { isShown } from '../../../shared/lib/shown';
import { seatsOpen } from '../../../shared/lib/todayWidgets';
import type { ProposalRows } from '../../../widgets/proposals';
import type { OrdersGroup } from '../../../widgets/orders-in';
import { aboveTask } from './aboveTask';
import { bedTask } from './bedTask';
import { brokenTask } from './brokenTask';
import { heldTask } from './heldTask';
import { clashTask } from './clashTask';
import type { RoundState } from '../../../../core/org';
import { stopTask } from './stopTask';
import { dayJobs } from './dayJobs';
import { endJobs } from './endJobs';
import { leavingTask } from './leavingTask';
import { ordersTask } from './ordersTask';
import { deskFullTask, orgTask } from './orgTask';
import { paperTasks } from './paperTasks';
import { proposalTask } from './proposalTask';
import { ranksTask } from './ranksTask';
import { childTasks } from './readOnly';
import type { useToday } from './useToday';
import { todayTasks, type TodayTask } from './view';

/** What the screen reads besides `useToday`. */
export interface JobsInput {
  t: ReturnType<typeof useToday>;
  ro: boolean;
  ownOrg: OrgFile | null;
  /** The office whose «send» job shows (`sendOrgOf`). */
  org: OrgFile | null;
  sentAt: string | undefined;
  clashes: readonly AsmClash[];
  deskFull: boolean;
  round: RoundState;
  /** The papers the other desks made or printed. */
  others: PaperRec[];
  props: ProposalRows;
  fromAbove: readonly OrdersGroup[];
  made: (PaperRec & { file: string })[];
  madeDays: MadeDays | undefined;
  send: () => void;
}

/** The empty seats of tomorrow; none with «Υπηρεσίες» closed. */
export const emptyShown = (t: ReturnType<typeof useToday>): number =>
  seatsOpen(t.state.settings) ? t.empty : 0;

/** Every job of the day. */
export function todayJobs(a: JobsInput): TodayTask[] {
  const { t, ro, ownOrg, org } = a;
  const { state, today, tomorrow, nav, usb, boot, pm, due } = t;
  const st = state.settings;
  // seats against a rule; a desk that does not own the duties gets the line with no button (L3.6)
  const ownsDuty = ro || !ownOrg || ownsArea(ownOrg, 'duty');
  const exchange = isShown(st, 'exchange');
  return childTasks(ro, [
    // the shared folder stopped: first, its button opens «Ανταλλαγή»
    ...(exchange && !ro ? stopTask(a.round, ownOrg?.folder, today, () => nav.go('exchange')) : []),
    ...brokenTask(seatsOpen(st) ? t.broken : 0, today, nav, ownsDuty, t.brokenLeft),
    ...(ro ? [] : heldTask(state, ownOrg, today, nav)),
    ...(fnShown(st, 'people') && exchange ? clashTask(a.clashes, nav) : []), // its button opens «Ανταλλαγή»
    ...proposalTask(a.props),
    ...ordersTask(a.fromAbove),
    ...(ro ? [] : aboveTask(state, tomorrow, nav, ownOrg?.parent)),
    ...endJobs(t.endAll, st, nav),
    ...leavingTask(state, today, nav),
    ...dayJobs({ state, today, nowMin: t.now, made: [...a.others, ...a.made], madeDays: newestMade(a.madeDays, boot.madeDays), nav, keeps: t.keeps }),
    ...(exchange ? orgTask(org, a.sentAt, today, a.send, !!stoppedOf(a.round, ownOrg?.folder)) : []),
    ...(exchange ? deskFullTask(a.deskFull, () => nav.go('exchange')) : []),
    ...paperTasks(a.made, today, tomorrow, (f) => void window.api.printFile(f), st),
    ...todayTasks({
      state,
      pm,
      today,
      tomorrow,
      empty: emptyShown(t),
      due,
      boot,
      nav,
      usb,
      maint: t.maint,
      cgaps: t.cgaps,
    }),
    ...(ro ? [] : bedTask(state, nav)),
    ...(ro ? [] : ranksTask(state, nav)), // ranks 2027: no hour, so the last of the jobs needed now
  ]);
}
