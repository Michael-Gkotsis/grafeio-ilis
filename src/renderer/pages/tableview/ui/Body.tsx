// The middle of the page: the table (or its waiting or empty state) and the side panel beside it.
//
// Purpose: `Body` draws the grid of the shown answer and the one open panel.
// Does NOT: ask (the hooks do) or count.
// Owner layer: renderer/pages/tableview.
// Why: the panel closes by Esc or «Κλείσε» and the table stays where it was.
// Covering test: test/tableview-screen.test.ts.
import { lazy, Suspense, useEffect, useMemo, useRef } from 'react';
import { fmtCell, isOwnId, isRowId, MAX_OWN_ROWS, picksMen, textsOf } from '../../../../core/tableview';
import { DEFAULT_HK_TIME } from '../../../../core/duty/statuses';
import { reportOf } from '../../../../core/model/unit';
import { useStore } from '../../../shared/model';
import { colOf, setTurned } from '../model/edit';
import { gridOf, listable, rowTitle, type GCell, type Grid } from '../model/grid';
import { numberAt, pctPart } from '../model/pctGrid';
import { firstLevel, openLines } from '../model/officeTree';
import { stepAsk, stepOfId } from '../model/splitGrid';
import { findBy, focusSoon } from '../model/tableFocus';
import { useHeadMenu, type MenuAt } from '../model/useHeadMenu';
import type { RowPick } from '../model/useRowPick';
import type { TableState, Shown } from '../model/useTable';
import { useWho, type TableviewModel } from '../model/useTableview';
import { meaningOf } from '../model/words';
import type { Mark } from './Grid';
import { HeadMenu } from './HeadMenu';
import { MeaningPanel } from './MeaningPanel';
import { NoRows } from './NoRows';
import { OwnMeaning } from './OwnMeaning';
import { OwnPanel } from './own/OwnPanel';
import { OwnRowPanel } from './own/OwnRowPanel';
import { OwnRowMeaning } from './OwnRowMeaning';
import { SetupPanel } from './SetupPanel';
import { NoSoldiers, Skeleton } from './States';
import { useColumns } from './Summary';
import { TableBox } from './TableBox';
import { Blocked } from './ViewNotes';
import { WhoPanel } from './WhoPanel';
import { colWords } from '../model/shownWords';
import { fnShown, sideShown } from '../../../shared/lib/functions';

// why lazy: the chart kit stays out of the page until «Γράφημα» is pressed
const ChartView = lazy(() => import('./chart/ChartView').then((x) => ({ default: x.ChartView })));

/** The rows that have a tick box. */
const tickable = (grid: Grid): string[] =>
  grid.rows.filter((r) => !r.depth && (!r.group || !r.count)).map((r) => r.key);

/** The column of the open menu or meaning panel, and the reference cell of the panel. */
function useMark(m: TableviewModel, shown: Shown | null, grid: Grid | null, at: MenuAt | null): Mark | null {
  const panel = m.panel;
  const col = at?.kind === 'col' ? at.id : '';
  const draft = m.live?.col ?? '';
  return useMemo(() => {
    if (col || draft) return { col: col || draft, row: '' };
    return panel?.k === 'meaning' && grid && shown
      ? { col: panel.col, row: refCell(grid, shown, panel.col)?.row ?? '' }
      : null;
  }, [panel, grid, col, draft]);
}

/** The cell the meaning panel speaks of: the reference day of a table of days, else the «Σύνολο» line. */
function refCell(grid: Grid, shown: Shown, col: string): { row: string; cell: GCell } | null {
  const at = grid.cols.findIndex((c) => c.id === col);
  const byDay = shown.def.row.by === 'day' && !shown.def.row.step;
  const row = byDay ? grid.rows.find((r) => r.key === shown.answer.ref) : grid.ends.find((e) => e.key === 'total');
  if (!row?.key || at < 0) return null;
  return { row: row.key, cell: row.cells[at] };
}

function Meaning({ m, shown, grid }: { m: TableviewModel; shown: Shown; grid: Grid }) {
  const { state } = useStore();
  const id = m.panel?.k === 'meaning' ? m.panel.col : '';
  // why not only the shown columns: the meaning of an own column leads to the columns of its formula
  const col = colOf(state, shown.def, id);
  if (!col) return null;
  if (isOwnId(id)) return <OwnMeaning m={m} def={shown.def} col={col} />;
  const meaning = meaningOf(colWords(state.settings, col), {
    answer: shown.answer,
    ids: shown.def.cols,
    byDay: shown.def.row.by === 'day',
    moment: shown.moment,
    hkTime: state.rules.hkTime || DEFAULT_HK_TIME,
    report: reportOf(state.settings),
    count: shown.def.count,
  });
  const ref = refCell(grid, shown, id);
  const key = ref?.row ?? shown.answer.rows.find((r) => r.kind === 'row')?.key ?? '';
  const share = pctPart({ def: shown.def, answer: shown.answer, col, key, texts: textsOf(state, shown.def) });
  // the list is of the number, also when the cell shows the percentage
  const listedN =
    share && ref ? fmtCell(numberAt(shown.def, shown.answer, id, ref.row), col.dec, !!col.signed) : ref?.cell.text;
  const listed = ref?.cell.press && listable(col, shown.def.row.by === 'day' ? 'day' : 'total');
  return (
    <MeaningPanel
      col={col}
      meaning={share ? { ...meaning, parts: [...meaning.parts, share] } : meaning}
      who={
        listed && ref
          ? {
              n: listedN!,
              open: () => m.open({ k: 'who', row: ref.row, col: id, rowLabel: rowTitle(grid, ref.row) }),
            }
          : undefined
      }
      onClose={m.close}
    />
  );
}

/** The first heading or row name of the table. */
const firstControl = () => document.querySelector<HTMLElement>('.tv__t [data-x]');

/** Gives the focus to the table that «Άνοιξε ως πίνακα» made, also after its answer draws it again. */
function useToTable(shown: Shown | null, grid: Grid | null) {
  const wanted = useRef(false);
  useEffect(() => {
    if (!wanted.current || !shown || !picksMen(shown.def)) return;
    wanted.current = false;
    focusSoon(firstControl);
  }, [grid]);
  return () => {
    wanted.current = true;
    focusSoon(firstControl);
  };
}

interface SideProps {
  m: TableviewModel;
  shown: Shown | null;
  grid: Grid | null;
  toTable: () => void;
}

function Side({ m, shown, grid, toTable }: SideProps) {
  const step = useMemo(() => stepAsk(m.panel, shown), [m.panel, shown]);
  const who = useWho(step.panel, step.shown);
  const { settings } = useStore().state;
  if (!m.panel) return null;
  if (m.panel.k === 'setup') return <SetupPanel tab={m.panel.tab} m={m} shown={shown} />;
  if (m.panel.k === 'own') {
    const { id, from } = m.panel;
    return <OwnPanel key={m.view.id + m.def.row.by + (id ?? from ?? '')} m={m} shown={shown} id={id} from={from} />;
  }
  if (m.panel.k === 'ownRow') {
    const { id } = m.panel;
    return <OwnRowPanel key={m.view.id + m.def.row.by + (id ?? '')} m={m} shown={shown} id={id} />;
  }
  if (!shown || !grid) return null;
  if (m.panel.k === 'meaning')
    return isRowId(m.panel.col) ? (
      <OwnRowMeaning m={m} shown={shown} id={m.panel.col} />
    ) : (
      <Meaning m={m} shown={shown} grid={grid} />
    );
  const { col, row, rowLabel } = m.panel;
  const at = grid.cols.find((c) => c.id === col);
  // a step is the column of its split, over the days of the step
  const colName = at?.step
    ? [grid.cols.find((c) => c.id === stepOfId(col)?.col)?.name, at.name].join(' · ')
    : (at?.name ?? '');
  return (
    <WhoPanel
      key={row + col}
      rowLabel={rowLabel}
      colId={stepOfId(col)?.col ?? col}
      colName={colName}
      onTable={(pids, kind) => {
        m.openList(
          step.shown ?? shown,
          { col: stepOfId(col)?.col ?? col, row, pids },
          [colName, rowLabel, kind].filter(Boolean).join(' · '),
        );
        toTable();
      }}
      who={who}
      own={shown.scope === 'own'}
      closed={{
        people: !fnShown(settings, 'people'),
        cadre: !fnShown(settings, 'cadre'),
        soldiers: !sideShown(settings, 'p'),
      }}
      onClose={m.close}
    />
  );
}

/** The table, its menu and the panel. */
export function Body({ m, t, empty, pick }: { m: TableviewModel; t: TableState; empty: boolean; pick: RowPick }) {
  const { shown } = t;
  const { today } = useStore();
  const cols = useColumns(shown?.def);
  const full = useMemo(() => (shown ? gridOf(shown.def, shown.answer, cols, today) : null), [shown]);
  const grid = useMemo(() => full && openLines(full, m.lines.open, !!shown?.def.turned), [full, m.lines.open, shown]);
  const menu = useHeadMenu({ m, shown, grid, pick });
  const mark = useMark(m, shown, grid, menu.at);
  const toTable = useToTable(shown, grid);
  const plus = () => {
    m.open({ k: 'setup', tab: 'cols' });
    focusSoon(() => document.querySelector<HTMLElement>('.tv__panel .tv__search'));
  };
  const table = () => {
    if (empty) return <NoSoldiers />;
    if (m.blocked.length) return <Blocked m={m} />;
    if (!grid || !shown) return t.slow ? <Skeleton /> : <div className="tv__box" />;
    if (shown.answer.shown?.n === 0) return <NoRows m={m} shown={shown} />;
    if (m.chart.on)
      return (
        <Suspense fallback={<div className="tv__box" />}>
          <ChartView
            def={shown.def}
            answer={shown.answer}
            grid={firstLevel(grid)}
            cols={cols}
            viewId={m.view.id}
            state={m.chart}
            title={m.title}
            busy={t.busy}
            dim={t.busy && t.slow}
            onOpen={(row, col, rowLabel) => m.open({ k: 'who', row, col, rowLabel })}
          />
        </Suspense>
      );
    return (
      <TableBox
        grid={grid}
        turned={!!shown.def.turned}
        viewKey={shown.key}
        question={shown.scope + shown.key + JSON.stringify(shown.def)}
        busy={t.busy}
        dim={t.busy && t.slow}
        label={m.title}
        mark={mark}
        pressed={
          m.panel?.k === 'who'
            ? { row: m.panel.row, col: m.panel.col }
            : m.panel?.k === 'meaning'
              ? { col: m.panel.col }
              : undefined
        }
        // why: an own column is often last, past the right edge of the box
        keep={m.live?.col ?? (m.panel?.k === 'meaning' && isOwnId(m.panel.col) ? m.panel.col : undefined)}
        ticked={pick.ticked}
        onHead={menu.openCol}
        onRow={menu.openRow}
        onOpen={m.lines.toggle}
        onTick={(row, shift) => pick.toggle(row, shift, tickable(grid))}
        onPlus={plus}
        // a comparison has no own rows
        addRow={
          shown.def.cmp
            ? undefined
            : (shown.def.ownRows?.length ?? 0) >= MAX_OWN_ROWS
              ? { off: 'Ως ' + MAX_OWN_ROWS + ' δικές σου ' + (shown.def.turned ? 'στήλες' : 'γραμμές') }
              : {}
        }
        onAddRow={() => m.open({ k: 'ownRow' })}
        // a comparison has its own shape
        onTurn={shown.def.cmp || !grid.rows.length ? undefined : () => m.setup.change((d) => setTurned(d, !d.turned))}
        onNumber={(row, col, rowLabel) => m.open({ k: 'who', row, col, rowLabel })}
      />
    );
  };
  const at = menu.at;
  return (
    <div className="tv__main">
      {table()}
      {at && grid && shown?.answer.shown?.n !== 0 && (
        <HeadMenu
          key={at.kind + at.id}
          label={at.kind === 'col' ? (grid.cols.find((c) => c.id === at.id)?.name ?? '') : rowTitle(grid, at.id)}
          groups={menu.rows}
          anchor={() => findBy(at.kind === 'col' ? 'head' : 'rowhead', at.id)}
          drawn={grid}
          onClose={menu.close}
          picker={menu.picker}
        />
      )}
      <Side m={m} shown={shown} grid={grid} toTable={toTable} />
    </div>
  );
}
