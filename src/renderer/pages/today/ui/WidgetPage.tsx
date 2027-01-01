// «Σήμερα» with a stored layout: the fixed messages, then the chosen widgets on a grid of four columns.
//
// Purpose: `WidgetPage`, what `TodayScreen` draws when `Settings.todayPage` is there.
// Does NOT: read the store (it gets what `TodayScreen` computed), write the setting or draw a widget (ui/widgets.tsx).
// Owner layer: renderer/pages/today. Why: the fixed messages cannot be hidden, and a hidden job that cannot wait is said.
// Covering test: test/today-layout-screen.test.ts.
import type { ReactNode } from 'react';
import { readTodayPage } from '../../../../core/today/readPage';
import { dutyStartOf } from '../../../../shared/domain';
import { RestoredNote } from '../../../features/restore-backup';
import { ClashCard } from '../../../widgets/desk-clash';
import { OrdersInCard } from '../../../widgets/orders-in';
import { ProposalsCard } from '../../../widgets/proposals';
import { SourcesAlert } from '../../../widgets/sources-alert';
import { WIDGETS, viewIdOf } from '../../../shared/lib/todayWidgets';
import { useTodayViewDraw } from '../../../shared/model';
import { Button, PageHeader } from '../../../shared/ui';
import { emptyShown } from '../model/jobs';
import { hiddenUrgent, splitJobs, type PlacedWidget } from '../model/layout';
import { todaySub } from '../model/view';
import { DataFallbackAlert } from './DataFallbackAlert';
import { hiddenLine } from './HiddenJobs';
import { pickAct } from './TodayTiles';
import { drawWidget, type WidgetCtx } from './widgets';

/** Props of `WidgetPage`. */
export interface WidgetPageProps extends Omit<WidgetCtx, 'jobs'> {
  /** Every job of the day; the page leaves out the kinds that are off. */
  tasks: WidgetCtx['jobs'];
  layout: PlacedWidget[];
  /** The windows of the screen. */
  dialogs: ReactNode;
}

const hasTiles = (id: string): boolean => WIDGETS.some((d) => d.id === id && !!d.tiles);

/** The page. */
export function WidgetPage({ tasks, done, layout, dialogs, ...rest }: WidgetPageProps) {
  const view = useTodayViewDraw();
  const { t, ro } = rest;
  const { state, today, boot } = t;
  const st = state.settings;
  const page = readTodayPage(st.todayPage);
  const jobs = splitJobs(tasks, page).shown;
  const hasList = layout.some((w) => w.id === 'jobs');
  const urgent = hiddenUrgent(tasks, page, hasList);
  // the header counts what the page says: the jobs of the list and the hidden urgent ones
  const said = [...(hasList ? jobs : []), ...urgent];
  const empty = said.some((j) => j.key === 'empty') ? emptyShown(t) : 0;
  const pick = layout.some((w) => w.id === 'do') ? undefined : pickAct(t, ro);
  const ctx: WidgetCtx = { ...rest, jobs, done: splitJobs(done, page).shown };
  return (
    <div>
      <PageHeader title="Σήμερα" sub={todaySub(today, said.length, empty, dutyStartOf(st))}>
        {/* the row of the tiles' menu, when the page has no tiles */}
        {pick && (
          <Button variant="ghost" size="sm" onClick={pick}>
            Διάλεξε τι δείχνει…
          </Button>
        )}
      </PageHeader>
      <div className="tw__top">
        {!ro && boot.dataFallback && <DataFallbackAlert dir={boot.dataDir} />}
        {!ro && <RestoredNote from={boot.restoredFrom} />}
        {!ro && <SourcesAlert />}
        <ClashCard />
        {hiddenLine(urgent, today)}
        <ProposalsCard />
        <OrdersInCard />
      </div>
      <div className="tw">
        {layout.map((w) => {
          const id = viewIdOf(w.id);
          return (
            <div key={w.id} className={'tw__w tw__w--' + w.size + (hasTiles(w.id) ? ' tw__w--tiles' : '')}>
              {id === null ? drawWidget(ctx, w) : view(id)}
            </div>
          );
        })}
      </div>
      {dialogs}
    </div>
  );
}
