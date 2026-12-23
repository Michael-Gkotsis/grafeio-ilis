// «Σήμερα», the first screen: counts, the tasks of the day, who is away and what ends.
// Purpose: `TodayScreen`, the only screen the app loads before it can show anything (routes.ts keeps it eager).
// Does NOT: hold state (model/useToday.ts), hold the rules (model/view.ts) or draw the cards (ui/TodayCards.tsx).
// Owner layer: renderer/pages/today. Why: moved from screens/today.ts (Phase 6); htm became TSX with the same markup,
//   text nodes, keys and hook order. The parts are plain functions called as `{part(x)}`, not components, so the
//   React render counts stay as they were.
// Covering test: test/screens-main.test.ts (HTML snapshot), test/notes.test.ts (note reminders on the screen),
//   test/today-page-view.test.ts.
import { useMemo, useState } from 'react';
import { DayFormsDialog, dayItems } from '../../../features/day-forms';
import { SendDialog } from '../../../features/org-send';
import { RestoredNote } from '../../../features/restore-backup';
import { OrdersInCard, ordersInRows } from '../../../widgets/orders-in';
import { ProposalsCard, proposalRows } from '../../../widgets/proposals';
import { SourcesAlert, useSourceStatus } from '../../../widgets/sources-alert';
import { Alert, PageHeader } from '../../../shared/ui';
import { dutyStartOf } from '../../../../shared/domain';
import { isShown } from '../../../shared/lib/shown';
import { useClashes, useHkaiGap, useOrg, useReadOnly, useTodayArea } from '../../../shared/model';
import { childDone } from '../model/readOnly';
import { emptyShown, todayJobs } from '../model/jobs';
import { statusShown } from '../../../shared/lib/openSide';
import { declareWords, paperWords, tileKeys } from '../model/tiles';
import { fnShown, sidesOf } from '../../../shared/lib/functions';
import { CadreOnboarding, cadreCards } from './CadreCards';
import { useToday } from '../model/useToday';
import { todayDone, usbWhen } from '../model/done';
import { donePaper } from '../model/paperTasks';
import { hasDesks, isMainDesk } from '../../../../core/org';
import { sendOrgOf } from '../model/orgTask';
import { useOrgNext } from '../model/useOrgNext';
import { useDeskFull } from '../model/useDeskFull';
import { nowBoxes } from '../model/nowBoxes';
import { endRows, todaySub } from '../model/view';
import { isUnit } from '../../../../shared/mode';
import { TodayMoves } from '../../../features/unit-moves';
import { DoNowTiles, type TileActs } from './TodayTiles';
import { ToParentCard } from './ToParentCard';
import { awayCard, endsCard, kolCard, onboarding, returnsCard } from './TodayCards';
import { TodayJobs } from './TodayJobs';
import { EndedToday } from './EndedToday';
import { lochosNow, type NowBox } from './LochosNow';

/** What the two header rows of «Σήμερα» do: the actions of the tiles. */
function tileActs({ nav, today, setForms }: ReturnType<typeof useToday>): TileActs['go'] {
  return {
    declare: () => nav.declare({}),
    forms: () => setForms(true),
    outs: () => nav.go('outs', { outDate: today }),
    hkai: () => nav.go('hkai', { hkaiDate: today }),
    guard: () => nav.go('guard'),
    arms: () => nav.go('weapons', { wtab: 'moves' }),
    cduty: () => nav.go('cadre', { cview: 'duty' }),
  };
}

/** The «Σήμερα» page. */
export function TodayScreen() {
  const t = useToday();
  const { org: ownOrg, sentAt } = useOrg();
  // a child office shown read only: the own «send to parent» card and job are not its business
  const ro = useReadOnly();
  const analyses = useTodayArea();
  const org = sendOrgOf(ownOrg, ro);
  const [sending, setSending] = useState(false);
  const orgNext = useOrgNext(!!org?.parent, sentAt);
  // L3.6: only the main desk of an office with offices below asks, after the first paint; a copy and a company never do
  const clashes = useClashes(!ro && !!ownOrg && isMainDesk(ownOrg) && ownOrg.children.length > 0, t.today, ownOrg);
  const deskFull = useDeskFull(!ro && !!ownOrg && hasDesks(ownOrg) && !isMainDesk(ownOrg));
  const { state, today, tomorrow, boot, nav, usb, forms, setForms, due, c, kol, wOut, scan, cadre } = t;
  const st = state.settings;
  const sides = sidesOf(st);
  const gapWords = useMemo(() => gapWordsOf(st), [st]);
  const hkGap = useHkaiGap(state, today, gapWords);
  const status = useSourceStatus();
  const made = status.forms;
  // its buttons fill the own office: never a copy
  if (!ro && sides !== 'c' && !c.total) return onboarding(state, nav);
  if (!ro && cadre && !state.cadreList.some((m) => m.active)) return <CadreOnboarding state={state} nav={nav} />;
  // What must be done today and what merely ends. Order: what is needed now, then by the hour (TodayJobs sorts)
  const props = proposalRows(state, ro ? null : ownOrg); // L3.4: only with desks, only the own office
  const fromAbove = ro ? [] : ordersInRows(state); // L3.5b: lines of the orders from the office above
  const tasks = todayJobs({
    t,
    ro,
    ownOrg,
    org,
    sentAt,
    clashes,
    deskFull,
    props,
    fromAbove,
    made,
    madeDays: status.madeDays,
    send: () => setSending(true),
  });
  const done = childDone(
    ro,
    todayDone({ state, today, tomorrow, paper: donePaper(made, tomorrow), lastUsb: boot.lastUsb ?? undefined, usbIsDue: due, nav, usb }),
  );
  const boxes: NowBox[] = nowBoxes({ settings: st, today, nav, c, kol, wOut, nRec: scan.nRec, cadre: cadre?.counts });
  return (
    <div>
      <PageHeader title="Σήμερα" sub={todaySub(today, tasks.length, emptyShown(t), dutyStartOf(st))} />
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
          keys={tileKeys(st, dayItems(state, today, tomorrow).length, ro)}
          go={tileActs(t)}
          papers={paperWords(st)}
          declare={declareWords(st)}
          usb={usb}
          usbWhen={usbWhen(boot.lastUsb, today)}
          readOnly={ro}
        />
        {lochosNow(boxes, sides === 'c' || !isShown(st, 'hkai') ? '' : hkGap, ownOrg?.self, sides === 'c')}
      </div>
      {!ro && <SourcesAlert />}
      <TodayJobs tasks={tasks} done={done} today={today} />
      {analyses}
      <ProposalsCard />
      <OrdersInCard />
      {!ro && fnShown(st, 'records.leave', 'p') && <EndedToday />}
      <div className="cols cols--b">
        {cadre ? cadreCards(state, today, nav, cadre, t.endAll) : soldierCards(t)}
        {org?.parent && isShown(st, 'exchange') && (
          <ToParentCard org={org} sentAt={sentAt} today={today} next={orgNext} onSend={() => setSending(true)} />
        )}
        {isUnit(st) && fnShown(st, 'records.kin', 'p') && <TodayMoves />}
        {!cadre && endsPart(t)}
      </div>
      {forms && <DayFormsDialog onClose={() => setForms(false)} />}
      {sending && org && <SendDialog org={org} onClose={() => setSending(false)} />}
    </div>
  );
}

/** «Απόντες», «Κωλυόμενοι», «Ποιοι γυρίζουν» of the soldiers, each while its function is open. */
function soldierCards(t: ReturnType<typeof useToday>) {
  const st = t.state.settings;
  const strength = isShown(st, 'strength');
  return (
    <>
      {strength && awayCard(t)}
      {strength && t.kol.man.length > 0 && kolCard(t)}
      {t.away.some(({ s }) => statusShown(st, s)) && returnsCard(t)}
    </>
  );
}

/** «Λήγουν» of the soldiers: after «Κινήσεις», as before. */
function endsPart(t: ReturnType<typeof useToday>) {
  const ends = endRows(t.scan, t.endTxt, t.today);
  const endsIn7 = t.endAll.filter((r) => r.late || r.daysLeft <= 7).length;
  if (!fnShown(t.state.settings, 'ends', 'p') || (!ends.length && !endsIn7)) return null;
  return endsCard(t, ends, endsIn7);
}

/** What the line «Η ΗΚΑΙ μετρά …» may name. */
function gapWordsOf(st: ReturnType<typeof useToday>['state']['settings']) {
  const reasons: [string, string][] = [
    ['guard', 'υπηρεσία'],
    ['records.med', 'ΕΥ'],
    ['records.pun', 'ποινές'],
  ];
  return {
    cadre: fnShown(st, 'cadre') || sidesOf(st) === 'all',
    reasons: reasons.filter(([fn]) => fnShown(st, fn)).map(([, w]) => w),
  };
}
