// «Περίοδος»: the chips and «από – έως».
//
// Purpose: `PeriodPanel`.
// Does NOT: keep the period (the route does).
// Owner layer: renderer/pages/tableview.
// Why: a range the engine refuses (longer than a year) stays in the fields with the engine's words under them.
// Covering test: test/tableview-screen.test.ts.
import { useState } from 'react';
import { resolvePeriod, type PeriodSpec } from '../../../../core/tableview';
import { useStore } from '../../../shared/model';
import { DateRangeField } from '../../../shared/ui';
import { periodChips, periodText } from '../model/period';
import { Panel } from './Panel';

/** Props of `PeriodPanel`. */
export interface PeriodPanelProps {
  period: PeriodSpec;
  onPick: (p: PeriodSpec) => void;
  onClose: () => void;
}

/** The panel. */
export function PeriodPanel({ period, onPick, onClose }: PeriodPanelProps) {
  const { state, today } = useStore();
  const resolved = resolvePeriod(state, period, { today, now: 0 });
  const [range, setRange] = useState(
    resolved.ok ? { from: resolved.from, to: resolved.to } : { from: today, to: today },
  );
  const [error, setError] = useState('');
  const change = (from: string, to: string) => {
    setRange({ from, to });
    const spec: PeriodSpec = { k: 'range', from, to };
    const r = resolvePeriod(state, spec, { today, now: 0 });
    setError(r.ok ? '' : r.error);
    if (r.ok) onPick(spec);
  };
  const on = periodText(period);
  return (
    <Panel title="Περίοδος" onClose={onClose}>
      <div className="tv__chips">
        {periodChips(today).map((c) => (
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
              onPick(c.spec);
            }}
          >
            {c.label}
          </button>
        ))}
      </div>
      <h3 className="tv__phead3">Ή από – έως</h3>
      <DateRangeField from={range.from} to={range.to} onChange={change} />
      {error && (
        <p className="tv__error" role="alert">
          {error}
        </p>
      )}
    </Panel>
  );
}
