// The screen of the current route, or what takes its place in the scope «Όλη η Μονάδα» (Office levels PR 1.5).
//
// Purpose: `ScreenSlot` draws the screen of the route; in «Όλη η Μονάδα» «Σήμερα» is the collective page and a screen
//   that shows one office at a time is the panel «Διάλεξε γραφείο» (`allScreen`, scopeModel.ts).
// Does NOT: decide which screens are collective (scopeModel.ts) or load a copy (ScopeProvider.tsx).
// Owner layer: renderer/app. Why: kept out of Shell.tsx, which is at its function-size limit.
// Covering test: test/levels-all.test.ts.
import { PickOffice, UnitToday } from '../pages/unit-today';
import { useScope } from '../shared/model';
import { DeskNote } from './DeskNote';
import { SCREENS, screenName } from './routes';
import { allScreen } from './scopeModel';
import type { ScreenId } from './screenId';

export function ScreenSlot({ view }: { view: ScreenId }) {
  const { all } = useScope();
  const kind = all ? allScreen(view) : null;
  const Screen = SCREENS[view].component;
  if (kind === 'today') return <UnitToday />;
  if (kind === 'pick') return <PickOffice name={screenName(view)} sum={view === 'strength'} />;
  return (
    <>
      <DeskNote view={view} />
      <Screen />
    </>
  );
}
