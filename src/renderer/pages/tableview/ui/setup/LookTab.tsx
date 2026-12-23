// The tab «Εμφάνιση»: «Πίνακας | Γράφημα», and with the chart its type, what it shows and which rows.
//
// Purpose: `LookTab`. A type or column that does not fit is greyed and its tip says why.
// Does NOT: decide what fits (model/chartTypes.ts), keep the choices (model/useChart.ts) or draw the chart.
// Owner layer: renderer/pages/tableview.
// Why: one place for how the numbers look; the chart and its Excel and print follow these choices.
// Covering test: test/tableview-chart-screen.test.ts.
import { useMemo } from 'react';
import { CHART_TYPES, type LookCol } from '../../../../../core/tableview/chartLook';
import { useStore } from '../../../../shared/model';
import { type Chart, chartOf, type ChartHead, type RowChoice } from '../../model/chart';
import { flipRow } from '../../model/chartData';
import { gridOf } from '../../model/grid';
import type { Hand } from '../../model/hand';
import { firstLevel } from '../../model/officeTree';
import type { ChartState } from '../../model/useChart';
import { ChartPop } from '../chart/ChartPop';
import { useColumns } from '../Summary';
import { type Choice, PickGrid } from './PickGrid';

/** The colours of the series, the lowest free one first. */
const SLOTS = [1, 2, 3, 4];

const lookCols = (head: ChartHead): LookCol[] => head.chosen.map((c) => ({ id: c.id, slot: c.slot as number }));

/** «Τι δείχνει»: a box for each column of the chart and each that can be added, in the order of the table. */
function Shows({ head, state, order }: { head: ChartHead; state: ChartState; order: string[] }) {
  const cols = lookCols(head);
  const rows = [
    ...head.chosen.map((c) => ({
      id: c.id,
      name: c.name,
      on: true,
      why: cols.length === 1 ? 'Το γράφημα θέλει μία στήλη' : '',
    })),
    ...head.list.map((c) => ({ id: c.id, name: c.name, on: false, why: c.why })),
  ].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const flip = (id: string, on: boolean) => {
    if (!on) return state.choose({ cols: cols.filter((c) => c.id !== id) });
    const slot = SLOTS.find((s) => !cols.some((c) => c.slot === s))!;
    state.choose({ cols: [...cols, { id, slot }] });
  };
  return (
    <>
      <h3 className="tv__lbl">Τι δείχνει</h3>
      {rows.map((r) => (
        <label key={r.id} className="tv__tick tv__shows" data-tip={r.why || undefined}>
          <input type="checkbox" checked={r.on} disabled={!!r.why} onChange={(e) => flip(r.id, e.target.checked)} />
          <span>{r.name}</span>
          {r.why && !r.on && <span className="tv__pop-why">{r.why}</span>}
        </label>
      ))}
    </>
  );
}

function RowList({ head, state }: { head: ChartHead; state: ChartState }) {
  const flip = (row: RowChoice, on: boolean) => state.choose(flipRow(state.look, head.rows, row, on, !!head.cut));
  return (
    <>
      <div className="tv__pop-all">
        <button type="button" className="tv__link" onClick={() => state.choose({ rowsOff: [], mineOn: [] })}>
          Όλες
        </button>
        <button
          type="button"
          className="tv__link"
          onClick={() => state.choose({ rowsOff: head.rows.map((r) => r.key), mineOn: [] })}
        >
          Καμία
        </button>
      </div>
      <ul className="tv__pop-list">
        {head.rows.map((r) => (
          <li key={r.key}>
            <label className="tv__tick tv__pop-tick">
              <input type="checkbox" checked={r.on} disabled={!!r.why} onChange={(e) => flip(r, e.target.checked)} />
              {r.label}
              {r.why && <span className="tv__pop-why">{r.why}</span>}
            </label>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The type, the columns and the rows of the chart. */
function Choices({ chart, state, order }: { chart: Chart & { head: ChartHead }; state: ChartState; order: string[] }) {
  const { head } = chart;
  const drawn = chart.kind === 'none' ? '' : chart.kind;
  const types: Choice[] = head.types
    .slice()
    .sort((x, y) => CHART_TYPES.indexOf(x.type) - CHART_TYPES.indexOf(y.type))
    .map((t) => ({
      id: t.type,
      label: t.label,
      on: t.type === drawn,
      why: t.why,
      pick: () => state.choose({ type: t.type }),
    }));
  return (
    <>
      <PickGrid title="Τύπος" choices={types} />
      <Shows head={head} state={state} order={order} />
      {head.rows.length > 0 && (
        <p className="tv__rowsline">
          <span>Γραμμές</span>
          <ChartPop
            label={head.rows.filter((r) => r.on).length + ' από ' + head.rows.length + ' ▾'}
            name="Γραμμές του γραφήματος"
            className="tv__chip tv__rows-btn"
          >
            {() => <RowList head={head} state={state} />}
          </ChartPop>
        </p>
      )}
    </>
  );
}

/** Props of `LookTab`. */
export interface LookTabProps {
  hand: Hand;
  chart: ChartState;
  /** The name of the view, part of the state of the chart. */
  viewId: string;
}

/** The tab. */
export function LookTab({ hand, chart: state, viewId }: LookTabProps) {
  const { today } = useStore();
  const { shown } = hand;
  const cols = useColumns(shown?.def);
  const chart = useMemo(
    () =>
      shown &&
      chartOf(
        shown.def,
        shown.answer,
        firstLevel(gridOf(shown.def, shown.answer, cols, today)),
        cols,
        state.look,
        viewId,
      ),
    [shown, state.look, viewId],
  );
  return (
    <>
      <h3 className="tv__ask">Πίνακας ή γράφημα;</h3>
      <PickGrid
        cols={2}
        choices={[
          { id: 'table', label: 'Πίνακας', on: !state.on, pick: () => state.show(false) },
          { id: 'chart', label: 'Γράφημα', on: state.on, pick: () => state.show(true) },
        ]}
      />
      {state.on && chart?.head && (
        <Choices chart={{ ...chart, head: chart.head }} state={state} order={shown!.def.cols} />
      )}
    </>
  );
}
