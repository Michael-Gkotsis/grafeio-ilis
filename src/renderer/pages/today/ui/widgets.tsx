// One draw function for each widget of «Σήμερα» (the ids of shared/lib/todayWidgets.ts).
//
// Purpose: `DRAW` (id → the card) and `drawWidget`, which calls the same parts as the page with no layout.
// Does NOT: decide which widgets show (model/layout.ts) or place them (ui/WidgetPage.tsx).
// Owner layer: renderer/pages/today. Why: a new card = one line in `WIDGETS` and one function here.
// Covering test: test/today-layout.test.ts, test/today-layout-screen.test.ts.
import type { NextPack, OrgFile } from '../../../../core/org';
import type { Tiered } from '../../../../core/org/tiers';
import { dayItems } from '../../../features/day-forms';
import { TodayMoves } from '../../../features/unit-moves';
import { sidesOf } from '../../../shared/lib/functions';
import { WIDGETS } from '../../../shared/lib/todayWidgets';
import type { TodayDone } from '../model/done';
import { usbWhen } from '../model/done';
import type { PlacedWidget } from '../model/layout';
import { chosenTileKeys, declareWords, paperWords } from '../model/tiles';
import type { useToday } from '../model/useToday';
import type { TodayTask } from '../model/view';
import { cadreAway, cadreBacks, cadreEnds, cadreKol } from './CadreCards';
import { DutiesWidget } from './DutiesWidget';
import { EndedToday } from './EndedToday';
import { lochosNow, type NowBox } from './LochosNow';
import { NotesWidget } from './NotesWidget';
import { SmallWidget, smallOf } from './SmallWidget';
import { awayCard, backsPart, endsPart, kolPart } from './TodayCards';
import { TodayJobs } from './TodayJobs';
import { DoNowTiles, pickAct, tileActs } from './TodayTiles';
import { ToParentCard } from './ToParentCard';

/** What the draw functions read. */
export interface WidgetCtx {
  t: ReturnType<typeof useToday>;
  ro: boolean;
  /** The office whose «send» card shows (`sendOrgOf`). */
  org: OrgFile | null;
  orgNext: NextPack | null;
  sentAt: string | undefined;
  /** The jobs and done lines of the list (without the kinds that are off). */
  jobs: TodayTask[];
  done: TodayDone[];
  boxes: NowBox[];
  hkGap: string;
  shownOffice: Tiered | null | undefined;
  onSend: () => void;
}

type Draw = (c: WidgetCtx, w: PlacedWidget) => React.ReactNode;

function drawDo({ t, ro }: WidgetCtx, w: PlacedWidget) {
  const { state, today, tomorrow, boot, usb } = t;
  const st = state.settings;
  return (
    <DoNowTiles
      keys={chosenTileKeys(st, dayItems(state, today, tomorrow).length, ro, w.tiles)}
      go={tileActs(t)}
      papers={paperWords(st)}
      declare={declareWords(st)}
      usb={usb}
      pick={pickAct(t, ro)}
      usbWhen={usbWhen(boot.lastUsb, today)}
      readOnly={ro}
    />
  );
}

function drawNow({ t, boxes, hkGap, shownOffice }: WidgetCtx, w: PlacedWidget) {
  const chosen = w.tiles ? w.tiles.flatMap((k) => boxes.filter((b) => b.key === k)) : boxes;
  const people = boxes.some((b) => b.key === 'dyn');
  return lochosNow(chosen, hkGap, shownOffice, sidesOf(t.state.settings) === 'c', people);
}

const drawAway: Draw = ({ t }) => (t.cadre ? cadreAway(t.today, t.nav, t.cadre) : awayCard(t));
const drawKol: Draw = ({ t }) => (t.cadre ? cadreKol(t.today, t.nav, t.cadre) : kolPart(t));
const drawBacks: Draw = ({ t }) => (t.cadre ? cadreBacks(t.nav, t.cadre) : backsPart(t));
const drawEnds: Draw = ({ t }) => (t.cadre ? cadreEnds(t.nav, t.endAll) : endsPart(t));

/** The card of each widget id. */
export const DRAW: Readonly<Record<string, Draw>> = {
  do: drawDo,
  now: drawNow,
  jobs: ({ jobs, done, t }) => <TodayJobs tasks={jobs} done={done} today={t.today} />,
  duties: ({ t }, w) => <DutiesWidget t={t} size={w.size} />,
  notes: ({ t }, w) => <NotesWidget t={t} size={w.size} />,
  away: drawAway,
  kol: drawKol,
  backs: drawBacks,
  ends: drawEnds,
  endedToday: ({ ro }) => !ro && <EndedToday />,
  moves: () => <TodayMoves />,
  parent: ({ org, sentAt, orgNext, onSend, t }) =>
    org?.parent && <ToParentCard org={org} sentAt={sentAt} today={t.today} next={orgNext} onSend={onSend} />,
};

/** One widget in its size; the small size is a number and a title. */
export function drawWidget(c: WidgetCtx, w: PlacedWidget): React.ReactNode {
  if (w.size === 's' && smallOf[w.id]) {
    const title = WIDGETS.find((d) => d.id === w.id)!.label(c.t.state.settings, c.org);
    const small = smallOf[w.id](c.t);
    return <SmallWidget title={small.title ?? title} small={small} />;
  }
  return DRAW[w.id]?.(c, w);
}
