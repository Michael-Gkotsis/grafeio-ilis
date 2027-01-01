// «Σήμερα», the first screen: counts, the tasks of the day, who is away and what ends.
// Purpose: `TodayScreen`, the only screen the app loads before it can show anything (routes.ts keeps it eager).
// Does NOT: hold state (model/useToday.ts), hold the rules (model/view.ts) or draw the cards (ui/TodayCards.tsx).
// Owner layer: renderer/pages/today. Why: moved from screens/today.ts (Phase 6); htm became TSX with the same markup,
//   text nodes, keys and hook order. The parts are plain functions called as `{part(x)}`, not components, so the
//   React render counts stay as they were.
// Covering test: test/screens-main.test.ts (HTML snapshot), test/notes.test.ts (note reminders on the screen),
//   test/today-page-view.test.ts.
import { DayFormsDialog, dayItems } from '../../../features/day-forms';
import { SendDialog } from '../../../features/org-send';
import { RestoredNote } from '../../../features/restore-backup';
import { ClashCard } from '../../../widgets/desk-clash';
import { OrdersInCard } from '../../../widgets/orders-in';
import { ProposalsCard } from '../../../widgets/proposals';
import { SourcesAlert } from '../../../widgets/sources-alert';
import { PageHeader } from '../../../shared/ui';
import { dutyStartOf } from '../../../../shared/domain';
import { isShown } from '../../../shared/lib/shown';
import { useHkaiGap, useShownOffice, useShownUnit, useTodayArea } from '../../../shared/model';
import { emptyShown } from '../model/jobs';
import { statusShown } from '../../../shared/lib/openSide';
import { declareWords, paperWords, tileKeys } from '../model/tiles';
import { fnShown, sidesOf } from '../../../shared/lib/functions';
import { CadreOnboarding, cadreCards } from './CadreCards';
import type { useToday } from '../model/useToday';
import { usbWhen } from '../model/done';
import { nowBoxes } from '../model/nowBoxes';
import { endRows, todaySub } from '../model/view';
import { isUnit } from '../../../../shared/mode';
import { TodayMoves } from '../../../features/unit-moves';
import { useTodayJobs } from '../model/useTodayJobs';
import { DataFallbackAlert } from './DataFallbackAlert';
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
  const { t, sentAt, ro, org, orgNext, tasks, done, sending, setSending } = useTodayJobs();
  const analyses = useTodayArea();
  const { state, today, tomorrow, boot, nav, usb, forms, setForms, c, kol, wOut, scan, cadre } = t;
  const st = state.settings;
  const sides = sidesOf(st);
  const hkGap = useHkaiGap(state, today);
  const shownOffice = useShownOffice();
  const unit = useShownUnit();
  // its buttons fill the own office: never a copy
  if (!ro && sides !== 'c' && !c.total) return onboarding(state, nav, unit.of);
  if (!ro && cadre && !state.cadreList.some((m) => m.active)) return <CadreOnboarding state={state} nav={nav} />;
  const boxes: NowBox[] = nowBoxes({ settings: st, today, nav, c, kol, wOut, nRec: scan.nRec, cadre: cadre?.counts });
  return (
    <div>
      <PageHeader title="Σήμερα" sub={todaySub(today, tasks.length, emptyShown(t), dutyStartOf(st))} />
      {!ro && boot.dataFallback && <DataFallbackAlert dir={boot.dataDir} />}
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
        {lochosNow(boxes, sides === 'c' || !isShown(st, 'hkai') ? '' : hkGap, shownOffice, sides === 'c')}
      </div>
      {!ro && <SourcesAlert />}
      <ClashCard />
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
