// The two lines above the chart: «Τύπος» (the ways to draw) and «Στήλες» (the chosen columns) with «Γραμμές».
//
// Purpose: `ChartHead`. A type that does not fit is grey (`aria-disabled`, still focusable) and its tip says why.
// Does NOT: decide what fits (model/chartTypes.ts) or draw the chart.
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-chart-screen.test.ts.
import { useState } from 'react';
import { CHART_TYPES, type ChartType, type LookCol } from '../../../../../core/tableview/chartLook';
import { normGreek } from '../../../../../shared/text';
import { matches } from '../../../../shared/ui/dropdown';
import type { Chart, ChartHead as Head, RowChoice } from '../../model/chart';
import { flipRow } from '../../model/chartData';
import type { ChartState } from '../../model/useChart';
import { ChartPop } from './ChartPop';

/** The colours of the series, the lowest free one first. */
const SLOTS = [1, 2, 3, 4];

const lookCols = (head: Head): LookCol[] => head.chosen.map((c) => ({ id: c.id, slot: c.slot as number }));

function TypeLine({ head, drawn, state }: { head: Head; drawn: ChartType | ''; state: ChartState }) {
  const order = head.types.slice().sort((x, y) => CHART_TYPES.indexOf(x.type) - CHART_TYPES.indexOf(y.type));
  return (
    <fieldset className="tv__chart-row" aria-label="Τύπος">
      <span className="tv__chart-shows">Τύπος</span>
      {order.map((t) => (
        <button
          key={t.type}
          type="button"
          className="tv__type"
          aria-pressed={t.type === drawn}
          aria-disabled={t.why ? true : undefined}
          aria-label={t.why ? t.label + '. ' + t.why : undefined}
          data-tip={t.why || undefined}
          onClick={() => !t.why && state.choose({ type: t.type })}
        >
          {t.label}
        </button>
      ))}
    </fieldset>
  );
}

function ColList({ head, state, close }: { head: Head; state: ChartState; close: () => void }) {
  const [query, setQuery] = useState('');
  const found = head.list.filter((c) => !normGreek(query) || matches(c.name, query));
  const add = (id: string) => {
    const cols = lookCols(head);
    const slot = SLOTS.find((s) => !cols.some((c) => c.slot === s))!;
    state.choose({ cols: [...cols, { id, slot }] });
    close();
  };
  return (
    <>
      <input
        type="search"
        className="ui-input tv__pop-find"
        aria-label="Βρες στήλη"
        placeholder="Βρες στήλη"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul className="tv__pop-list">
        {found.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              className="tv__pop-item"
              aria-disabled={c.why ? true : undefined}
              onClick={() => !c.why && add(c.id)}
            >
              <span>{c.name}</span>
              {c.why && <span className="tv__pop-why">{c.why}</span>}
            </button>
          </li>
        ))}
        {!found.length && <li className="tv__pop-why">Καμία στήλη</li>}
      </ul>
    </>
  );
}

function RowList({ head, state }: { head: Head; state: ChartState }) {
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

function ColLine({ head, state }: { head: Head; state: ChartState }) {
  const only = head.chosen.length === 1;
  const drop = (id: string) => state.choose({ cols: lookCols(head).filter((c) => c.id !== id) });
  return (
    <div className="tv__chart-row">
      <span className="tv__chart-shows">Στήλες</span>
      {head.chosen.map((c) => (
        <span className="tv__col-chip" key={c.id}>
          {c.name}
          <button
            type="button"
            className="tv__col-x"
            aria-label={'Βγάλε: ' + c.name}
            aria-disabled={only ? true : undefined}
            data-tip={only ? 'Το γράφημα θέλει μία στήλη' : undefined}
            onClick={() => !only && drop(c.id)}
          >
            ×
          </button>
        </span>
      ))}
      <ChartPop label="+ Πρόσθεσε…" name="Πρόσθεσε στήλη" className="tv__link tv__col-add">
        {(close) => <ColList head={head} state={state} close={close} />}
      </ChartPop>
      {head.rows.length > 0 && (
        <span className="tv__chart-rows">
          <span className="tv__chart-shows">Γραμμές</span>
          <ChartPop
            label={head.rows.filter((r) => r.on).length + ' από ' + head.rows.length + ' ▾'}
            name="Γραμμές του γραφήματος"
            className="tv__type tv__rows-btn"
            end
          >
            {() => <RowList head={head} state={state} />}
          </ChartPop>
        </span>
      )}
    </div>
  );
}

/** The type and column lines of `chart`. */
export function ChartHead({ chart, state }: { chart: Chart & { head: Head }; state: ChartState }) {
  return (
    <>
      <TypeLine head={chart.head} drawn={chart.kind === 'none' ? '' : chart.kind} state={state} />
      <ColLine head={chart.head} state={state} />
    </>
  );
}
