// «Σήμερα», the first screen: counts, the tasks of the day, who is away and what ends.
// Purpose: `TodayScreen`, the only screen the app loads before it can show anything (routes.ts keeps it eager).
// Does NOT: hold state (model/useToday.ts), hold the rules (model/view.ts) or draw the cards (ui/TodayCards.tsx).
// Owner layer: renderer/pages/today. Why: moved from screens/today.ts (Phase 6); htm became TSX with the same markup,
//   text nodes, keys and hook order. The parts are plain functions called as `{part(x)}`, not components, so the
//   React render counts stay as they were.
// Covering test: test/screens-main.test.ts (HTML snapshot), test/notes.test.ts (note reminders on the screen),
//   test/today-page-view.test.ts.
import { useState } from 'react';
import { DayFormsDialog } from '../../../features/day-forms';
import { SendDialog } from '../../../features/org-send';
import { RestoredNote } from '../../../features/restore-backup';
import { OrdersInCard, ordersInRows } from '../../../widgets/orders-in';
import { ProposalsCard, proposalRows } from '../../../widgets/proposals';
import { SourcesAlert, useSourceStatus } from '../../../widgets/sources-alert';
import { Alert, PageHeader } from '../../../shared/ui';
import { dutyStartOf } from '../../../../shared/domain';
import { isShown } from '../../../shared/lib/shown';
import { useClashes, useHkaiGap, useOrg, useReadOnly } from '../../../shared/model';
import { childDone, childTasks } from '../model/readOnly';
import { useToday } from '../model/useToday';
import { todayDone, usbWhen } from '../model/done';
import { newestMade } from '../../../../core/forms/madeDays';
import { dayJobs } from '../model/dayJobs';
import { donePaper, paperTasks } from '../model/paperTasks';
import { brokenTask } from '../model/brokenTask';
import { hasDesks, isMainDesk, ownsArea } from '../../../../core/org';
import { clashTask } from '../model/clashTask';
import { deskFullTask, orgTask, sendOrgOf } from '../model/orgTask';
import { proposalTask } from '../model/proposalTask';
import { ordersTask } from '../model/ordersTask';
import { aboveTask } from '../model/aboveTask';
import { ranksTask } from '../model/ranksTask';
import { useOrgNext } from '../model/useOrgNext';
import { useDeskFull } from '../model/useDeskFull';
import { nowBoxes } from '../model/nowBoxes';
import { endJobs } from '../model/endJobs';
import { leavingTask } from '../model/leavingTask';
import { endRows, todaySub, todayTasks } from '../model/view';
import { isUnit } from '../../../../shared/mode';
import { TodayMoves } from '../../../features/unit-moves';
import { DoNowTiles } from './TodayTiles';
import { ToParentCard } from './ToParentCard';
import { awayCard, endsCard, kolCard, onboarding, returnsCard } from './TodayCards';
import { TodayJobs } from './TodayJobs';
import { EndedToday } from './EndedToday';
import { lochosNow, type NowBox } from './LochosNow';

/** The «Σήμερα» page. */
export function TodayScreen() {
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
  const { state, today, tomorrow, boot, nav, usb, forms, setForms, due, pm, c, empty, kol, wOut, scan } = t;
  const hkGap = useHkaiGap(state, today);
  const status = useSourceStatus();
  const made = status.forms;
  if (!c.total && !ro) return onboarding(state, nav); // its buttons fill the own office: never a copy
  // What must be done today and what merely ends. Order: what is needed now, then by the hour (TodayJobs sorts)
  // seats against a rule; a desk that does not own the duties gets the line with no button (L3.6)
  const ownsDuty = ro || !ownOrg || ownsArea(ownOrg, 'duty');
  const rules = brokenTask(isShown(state.settings, 'guard') ? t.broken : 0, today, nav, ownsDuty);
  const props = proposalRows(state, ro ? null : ownOrg); // L3.4: only with desks, only the own office
  const fromAbove = ro ? [] : ordersInRows(state); // L3.5b: lines of the orders from the office above
  const tasks = childTasks(ro, [
    ...rules,
    ...clashTask(clashes, nav),
    ...proposalTask(props),
    ...ordersTask(fromAbove),
    ...(ro ? [] : aboveTask(state, tomorrow, nav, ownOrg?.parent)),
    ...endJobs(t.endAll, state.settings, nav),
    ...leavingTask(state, today, nav),
    ...dayJobs({ state, today, nowMin: t.now, made, madeDays: newestMade(status.madeDays, boot.madeDays), nav }),
    ...orgTask(org, sentAt, today, () => setSending(true)),
    ...deskFullTask(deskFull, () => nav.go('exchange')),
    ...paperTasks(made, today, tomorrow, (f) => void window.api.printFile(f)),
    ...todayTasks({ state, pm, today, tomorrow, empty, due, boot, nav, usb, maint: t.maint, cgaps: t.cgaps }),
    ...(ro ? [] : ranksTask(state, nav)), // ranks 2027: no hour, so the last of the jobs needed now
  ]);
  const done = childDone(
    ro,
    todayDone({ state, today, tomorrow, paper: donePaper(made, tomorrow), lastUsb: boot.lastUsb ?? undefined, usbIsDue: due, nav, usb }),
  );
  const ends = endRows(scan, t.endTxt, today);
  const endsIn7 = t.endAll.filter((r) => r.late || r.daysLeft <= 7).length;
  // hidden screens (Ρυθμίσεις › Οθόνες και καρτέλες, main #421): their buttons and tasks leave, their numbers stay
  const sh = (view: string, tab?: string) => isShown(state.settings, view, tab);
  const boxes: NowBox[] = nowBoxes({ settings: state.settings, today, nav, c, kol, wOut, nRec: scan.nRec });
  return (
    <div>
      <PageHeader title="Σήμερα" sub={todaySub(today, tasks.length, empty, dutyStartOf(state.settings))} />
      {!ro && boot.dataFallback && (
        <Alert tone="warn">
          <span>
            <b>Τα δεδομένα είναι στο προφίλ του χρήστη</b> ({boot.dataDir}), όχι δίπλα στο GrafeioIlis.exe. Αν
            μεταφέρεις την εφαρμογή σε άλλο PC, πάρε μαζί και αυτόν τον φάκελο, ή κάνε «Αντίγραφο σε USB».
          </span>
        </Alert>
      )}
      {!ro && <RestoredNote from={boot.restoredFrom} />}
      <div className="today__top">
        <DoNowTiles
          declare={() => nav.declare({})}
          forms={() => setForms(true)}
          outs={() => nav.go('outs', { outDate: today })}
          hkai={() => nav.go('hkai', { hkaiDate: today })}
          showOuts={sh('outs')}
          showHkai={sh('hkai')}
          usb={usb}
          usbWhen={usbWhen(boot.lastUsb, today)}
          readOnly={ro}
        />
        {lochosNow(boxes, hkGap, ownOrg?.self)}
      </div>
      {!ro && <SourcesAlert />}
      <TodayJobs tasks={tasks} done={done} today={today} />
      <ProposalsCard />
      <OrdersInCard />
      {!ro && <EndedToday />}
      <div className="cols cols--b">
        {awayCard(t)}
        {kol.man.length > 0 && kolCard(t)}
        {t.away.length > 0 && returnsCard(t)}
        {org?.parent && <ToParentCard org={org} sentAt={sentAt} today={today} next={orgNext} onSend={() => setSending(true)} />}
        {isUnit(t.state.settings) && <TodayMoves />}
        {(ends.length > 0 || endsIn7 > 0) && endsCard(t, ends, endsIn7)}
      </div>
      {forms && <DayFormsDialog onClose={() => setForms(false)} />}
      {sending && org && <SendDialog org={org} onClose={() => setSending(false)} />}
    </div>
  );
}
