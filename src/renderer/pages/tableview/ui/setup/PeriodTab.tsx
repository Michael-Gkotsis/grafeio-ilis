// The tab «Περίοδος»: the chips, «από – έως» and the day of the numbers of one day.
//
// Purpose: `PeriodTab`.
// Does NOT: keep the period (the route does) or the day (model/useSetup.ts).
// Owner layer: renderer/pages/tableview.
// Why: a range the engine refuses (longer than a year) stays in the fields with the engine's words under them.
// Covering test: test/tableview-screen.test.ts, test/tableview-setup.test.ts.
import { useState } from 'react';
import { resolvePeriod, type PeriodSpec } from '../../../../../core/tableview';
import { useStore } from '../../../../shared/model';
import { sideShown } from '../../../../shared/lib/functions';
import { DateField, DateRangeField } from '../../../../shared/ui';
import { setDay } from '../../model/edit';
import { periodChips, periodText } from '../../model/period';
import type { Shown } from '../../model/useTable';
import type { TableviewModel } from '../../model/useTableview';
import { TimeSplit } from './TimeSplit';

/** The day whose numbers of one day the table shows; a table of days has one on each line. */
function DayField({ m, shown }: { m: TableviewModel; shown: Shown | null }) {
  if (m.def.row.by === 'day' || !shown) return null;
  const { from, to, ref } = shown.answer;
  return (
    <>
      <h3 className="tv__lbl">Οι αριθμοί μιας μέρας δείχνουν</h3>
      <DateField
        aria-label="Οι αριθμοί μιας μέρας δείχνουν"
        value={m.def.day ?? ref}
        min={from}
        max={to}
        onChange={(e) => m.setup.change((d) => setDay(d, e.target.value || undefined))}
      />
    </>
  );
}

/** The tab. */
export function PeriodTab({ m, shown }: { m: TableviewModel; shown: Shown | null }) {
  const { state, today } = useStore();
  const resolved = resolvePeriod(state, m.def.period, { today, now: 0 });
  const [range, setRange] = useState(
    resolved.ok ? { from: resolved.from, to: resolved.to } : { from: today, to: today },
  );
  const [error, setError] = useState('');
  const change = (from: string, to: string) => {
    setRange({ from, to });
    const spec: PeriodSpec = { k: 'range', from, to };
    const r = resolvePeriod(state, spec, { today, now: 0 });
    setError(r.ok ? '' : r.error);
    if (r.ok) m.setPeriod(spec);
  };
  const on = periodText(m.def.period);
  return (
    <>
      <div className="tv__chips">
        {periodChips(today, sideShown(state.settings, 'p')).map((c) => (
          <button
            key={c.label}
            type="button"
            className="tv__chip"
            aria-pressed={periodText(c.spec) === on}
            onClick={() => {
              const r = resolvePeriod(state, c.spec, { today, now: 0 });
              setError(r.ok ? '' : r.error);
              if (!r.ok) return;
              setRange({ from: r.from, to: r.to });
              m.setPeriod(c.spec);
            }}
          >
            {c.label}
          </button>
        ))}
      </div>
      <h3 className="tv__lbl">Ή από – έως</h3>
      <DateRangeField from={range.from} to={range.to} onChange={change} />
      {error && (
        <p className="tv__error" role="alert">
          {error}
        </p>
      )}
      <TimeSplit m={m} />
      <DayField m={m} shown={shown} />
    </>
  );
}
