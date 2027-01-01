// «Σήμερα», the first screen: counts, the tasks of the day, who is away and what ends.
// Purpose: `TodayScreen`, the only screen the app loads before it can show anything (routes.ts keeps it eager).
// Does NOT: hold state (model/useToday.ts), hold the rules (model/view.ts) or draw the cards (ui/TodayCards.tsx).
// Owner layer: renderer/pages/today. Why: moved from screens/today.ts (Phase 6); htm became TSX with the same markup,
//   text nodes, keys and hook order. The parts are plain functions called as `{part(x)}`, not components, so the
//   React render counts stay as they were. With a stored layout (`Settings.todayPage`) ui/WidgetPage.tsx draws the page.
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
import { declareWords, paperWords, tileKeys } from '../model/tiles';
import { sidesOf } from '../../../shared/lib/functions';
import { endedOpen, movesOpen, parentOpen } from '../../../shared/lib/todayWidgets';
import { layoutOf } from '../model/layout';
import { CadreOnboarding, cadreCards } from './CadreCards';
import { usbWhen } from '../model/done';
import { nowBoxes } from '../model/nowBoxes';
import { todaySub } from '../model/view';
import { TodayMoves } from '../../../features/unit-moves';
import { useTodayJobs } from '../model/useTodayJobs';
import { DataFallbackAlert } from './DataFallbackAlert';
import { DoNowTiles, pickAct, tileActs } from './TodayTiles';
import { WidgetPage } from './WidgetPage';
import { ToParentCard } from './ToParentCard';
import { endsPart, onboarding, soldierCards } from './TodayCards';
import { TodayJobs } from './TodayJobs';
import { EndedToday } from './EndedToday';
import { lochosNow, type NowBox } from './LochosNow';

/** The «Σήμερα» page. */
export function TodayScreen() {
  const { t, sentAt, ro, org, orgNext, tasks, done, sending, setSending } = useTodayJobs();
  const analyses = useTodayArea();
  const { state, today, tomorrow, boot, nav, usb, forms, setForms, c, kol, wOut, scan, cadre } = t;
  const st = state.settings;
  const sides = sidesOf(st);
  // null = the page as always; else the widgets of the stored page (model/layout.ts)
  const layout = layoutOf(st);
  const hkGap = useHkaiGap(state, today, !!layout && !layout.some((w) => w.id === 'now'));
  const shownOffice = useShownOffice();
  const unit = useShownUnit();
  // its buttons fill the own office: never a copy
  if (!ro && sides !== 'c' && !c.total) return onboarding(state, nav, unit.of);
  if (!ro && cadre && !state.cadreList.some((m) => m.active)) return <CadreOnboarding state={state} nav={nav} />;
  const boxes: NowBox[] = nowBoxes({ settings: st, today, nav, c, kol, wOut, nRec: scan.nRec, cadre: cadre?.counts });
  const gap = sides === 'c' || !isShown(st, 'hkai') ? '' : hkGap;
  const dialogs = (
    <>
      {forms && <DayFormsDialog onClose={() => setForms(false)} />}
      {sending && org && <SendDialog org={org} onClose={() => setSending(false)} />}
    </>
  );
  if (layout)
    return (
      <WidgetPage
        t={t}
        ro={ro}
        org={org}
        orgNext={orgNext}
        sentAt={sentAt}
        tasks={tasks}
        done={done}
        layout={layout}
        boxes={boxes}
        hkGap={gap}
        shownOffice={shownOffice}
        onSend={() => setSending(true)}
        dialogs={dialogs}
      />
    );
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
          pick={pickAct(t, ro)}
          usbWhen={usbWhen(boot.lastUsb, today)}
          readOnly={ro}
        />
        {lochosNow(boxes, gap, shownOffice, sides === 'c')}
      </div>
      {!ro && <SourcesAlert />}
      <ClashCard />
      <TodayJobs tasks={tasks} done={done} today={today} />
      {analyses}
      <ProposalsCard />
      <OrdersInCard />
      {!ro && endedOpen(st) && <EndedToday />}
      <div className="cols cols--b">
        {cadre ? cadreCards(state, today, nav, cadre, t.endAll) : soldierCards(t)}
        {org?.parent && parentOpen(st) && (
          <ToParentCard org={org} sentAt={sentAt} today={today} next={orgNext} onSend={() => setSending(true)} />
        )}
        {movesOpen(st) && <TodayMoves />}
        {!cadre && endsPart(t)}
      </div>
      {dialogs}
    </div>
  );
}
