// One card of «Σήμερα»: the name of the view, its days, its menu and the table or the chart.
//
// Purpose: `TodayCard` asks the numbers of its view as the page does, after the cards before it.
// Does NOT: change the view itself or keep the list (TodayCards.tsx).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-today-screen.test.ts.
import type { TableAnswer } from '../../../../../core/tableview';
import { fmtDay, fmtDayName } from '../../../../../core/tableview';
import { useNav, useStore } from '../../../../shared/model';
import { MoreMenu, type MoreSection } from '../../../../shared/ui';
import { chartOf } from '../../model/chart';
import { gridOf } from '../../model/grid';
import { openLookOf } from '../../model/openLook';
import { fitDef } from '../../model/savedViews';
import { cardTable } from '../../model/todayTable';
import type { TodayCard as Card } from '../../model/todayPlan';
import { useTable, type Line, type Shown } from '../../model/useTable';
import { scopeFor } from '../../model/useTableview';
import type { Views } from '../../model/useViews';
import { defOf } from '../../model/views';
import { useColumns } from '../Summary';
import { TodayChart } from './TodayChart';
import { TodayTable } from './TodayTable';

/** The changes of the list a card asks for. */
export interface CardActions {
  show: (show: 'table' | 'chart') => void;
  wide: (wide: boolean) => void;
  /** Missing at an end. */
  up?: () => void;
  down?: () => void;
  /** The place is set elsewhere (a page with a stored layout): no «Πιο πάνω» / «Πιο κάτω». */
  fixed?: boolean;
  remove: () => void;
}

/** «Τετ 23/12», or «01/12–23/12». */
const daysText = (a: TableAnswer): string =>
  a.from === a.to ? fmtDayName(a.from) : fmtDay(a.from) + '–' + fmtDay(a.to);

function menuOf(card: Card, act: CardActions): MoreSection[] {
  const { show, wide } = card.pick;
  return [
    {
      key: 'show',
      title: 'Δείξε',
      rows: [
        { key: 'table', label: 'Πίνακα', tick: show === 'table', onClick: () => act.show('table') },
        { key: 'chart', label: 'Γράφημα', tick: show === 'chart', onClick: () => act.show('chart') },
      ],
    },
    {
      key: 'width',
      title: 'Πλάτος',
      rows: [
        { key: 'half', label: 'Μισό', tick: !wide, onClick: () => act.wide(false) },
        { key: 'whole', label: 'Όλο', tick: !!wide, onClick: () => act.wide(true) },
      ],
    },
    ...(act.fixed
      ? []
      : [
          {
            key: 'place',
            rows: [
              { key: 'up', label: 'Πιο πάνω', disabled: !act.up, onClick: () => act.up?.() },
              { key: 'down', label: 'Πιο κάτω', disabled: !act.down, onClick: () => act.down?.() },
            ],
          },
        ]),
    { key: 'remove', rows: [{ key: 'remove', label: "Βγάλ' την από το Σήμερα", danger: true, onClick: act.remove }] },
  ];
}

function Body({ card, shown, views, open }: { card: Card; shown: Shown; views: Views; open: () => void }) {
  const { today } = useStore();
  const cols = useColumns(shown.def);
  const grid = gridOf(shown.def, shown.answer, cols, today);
  const { view, pick } = card;
  if (pick.show === 'table')
    return <TodayTable table={cardTable(grid, shown.def, !!pick.wide)} label={view.name} onOpen={open} />;
  const look = openLookOf(view, views.tvLook)?.chart ?? {};
  const chart = chartOf(shown.def, shown.answer, grid, cols, look);
  return <TodayChart chart={chart} label={view.name} onOpen={open} />;
}

/** Props of `TodayCard`. */
export interface TodayCardProps {
  card: Card;
  views: Views;
  hasOffices: boolean;
  line: Line;
  act: CardActions;
}

/** The card. */
export function TodayCard({ card, views, hasOffices, line, act }: TodayCardProps) {
  const { state } = useStore();
  const nav = useNav();
  const { view, problem, pick } = card;
  const def = fitDef(state, defOf(view, undefined));
  const scope = scopeFor(def, view, 'own', hasOffices);
  const t = useTable(def, view.id + '|today', scope, !!problem, [], line);
  const open = () => nav.go('analyses', { tvw: view.id });
  const say = problem || t.error;
  return (
    <article className={'tvt__card' + (pick.wide ? ' tvt__card--wide' : '')} data-view={view.id}>
      <header className="tvt__head">
        <h3 className="tvt__name">
          <button type="button" onClick={open}>
            {view.name}
          </button>
        </h3>
        {!say && t.shown && <span className="tvt__days">{daysText(t.shown.answer)}</span>}
        <MoreMenu small className="tvdots" label="⋯" name={'Περισσότερα: ' + view.name} sections={menuOf(card, act)} />
      </header>
      <div className={'tvt__body' + (!say && !t.shown ? ' tvt__body--wait' : '')} aria-busy={!say && t.busy}>
        {say ? (
          <p className="tvt__say">{say}</p>
        ) : (
          t.shown && <Body card={card} shown={t.shown} views={views} open={open} />
        )}
      </div>
    </article>
  );
}
