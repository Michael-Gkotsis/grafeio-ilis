// The screen of the current route, or what takes its place in the scope «Όλη η Μονάδα» (Office levels PR 1.5).
//
// Purpose: `ScreenSlot` draws the screen of the route; in «Όλη η Μονάδα» «Σήμερα» is the own jobs over the collective page and a screen
//   that shows one office at a time is the panel «Διάλεξε γραφείο» (`allScreen`, scopeModel.ts).
// Does NOT: decide which screens are collective (scopeModel.ts) or load a copy (ScopeProvider.tsx).
// Owner layer: renderer/app. Why: kept out of Shell.tsx, which is at its function-size limit.
// Covering test: test/levels-all.test.ts.
import { PickOffice, UnitToday } from '../pages/unit-today';
import { hasDesks } from '../../core/org';
import { TodayAreaCtx, TodayPickCtx, TodayViewCtx, useOrg, useScope } from '../shared/model';
import { DeskNote } from './DeskNote';
import { OwnToday } from './OwnToday';
import { SCREENS, screenName } from './routes';
import { allScreen } from './scopeModel';
import type { ScreenId } from './screenId';
import { drawTodayPicker, drawTodayView, TodayAnalyses } from './TodayAnalyses';

// why outside the component: one element, so a redraw of the slot does not draw it again
const TODAY_AREA = <TodayAnalyses />;

/** The screen, with what «Σήμερα» takes from the app layer (the cards of the analyses). */
export function ScreenSlot({ view }: { view: ScreenId }) {
  return (
    <TodayAreaCtx.Provider value={TODAY_AREA}>
      <TodayViewCtx.Provider value={drawTodayView}>
        <TodayPickCtx.Provider value={drawTodayPicker}>
          <Slot view={view} />
        </TodayPickCtx.Provider>
      </TodayViewCtx.Provider>
    </TodayAreaCtx.Provider>
  );
}

function Slot({ view }: { view: ScreenId }) {
  const { all, root } = useScope();
  const { org } = useOrg();
  const kind = all ? allScreen(view) : null;
  const Screen = SCREENS[view].component;
  // the total of all offices also has the work of the own office; «<child> · όλο» does not
  if (kind === 'today') return <UnitToday above={root ? undefined : <OwnToday />} />;
  if (kind === 'pick') return <PickOffice name={screenName(view)} />;
  // L3.2: only an office with more desks gets the read-only line; every other office keeps the same tree as before
  if (!org || !hasDesks(org)) return <Screen />;
  return (
    <>
      <DeskNote view={view} />
      <Screen />
    </>
  );
}
