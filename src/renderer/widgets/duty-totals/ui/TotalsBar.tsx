// The choices above the duty totals: ready periods, «Από» / «Έως», the split, the search of the page, and the Excel and print buttons.
//
// Purpose: `TotalsBar`.
// Does NOT: count anything (model/).
// Owner layer: renderer/widgets/duty-totals. Why: the same bar for soldiers and cadre.
// Covering test: test/duty-totals-screens.test.ts.
import type { ReactNode } from 'react';
import { Writable } from '../../../shared/model';
import { Button, DateField, Segmented } from '../../../shared/ui';
import type { DutyTotalsModel } from '../model/useDutyTotals';
import { useTotalsExport } from '../model/useTotalsExport';
import { SPLITS, type TotalsWho } from '../model/totalsView';

function ExportButtons({ who, m }: { who: TotalsWho; m: DutyTotalsModel }) {
  const { busy, run } = useTotalsExport(who, m.from, m.to, m.by);
  return (
    <Writable>
      <Button variant="outline" disabled={!!busy} onClick={() => void run(false)}>
        {busy === 'xl' ? 'Δημιουργία…' : 'Αποθήκευση σε Excel'}
      </Button>
      <Button variant="outline" disabled={!!busy} onClick={() => void run(true)}>
        {busy === 'print' ? 'Άνοιγμα…' : 'Εκτύπωση'}
      </Button>
    </Writable>
  );
}

export function TotalsBar({ who, m, find }: { who: TotalsWho; m: DutyTotalsModel; find: ReactNode }) {
  return (
    <>
      <div className="dtot__bar">
        {/* biome-ignore lint/a11y/useSemanticElements: a fieldset draws a border and a legend */}
        <div className="dtot__chips" role="group" aria-label="Διάστημα">
          {m.chips.map((c) => (
            <button
              key={c.label}
              type="button"
              className="dtot__chip"
              aria-pressed={c === m.chips.find((x) => x.from === m.from && x.to === m.to)}
              onClick={() => m.setPeriod(c.from, c.to)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>
      <div className="dtot__bar dtot__bar--range">
        <div className="dtot__range">
          <span>Από</span>
          <DateField
            aria-label="Από"
            value={m.from}
            onChange={(e) => m.setPeriod(e.target.value, [e.target.value, m.to].sort()[1])}
          />
          <span>Έως</span>
          <DateField aria-label="Έως" value={m.to} min={m.from} onChange={(e) => m.setPeriod(m.from, e.target.value)} />
        </div>
        <Segmented small label="Στήλες" value={m.by} onChange={m.setSplit} items={SPLITS} />
      </div>
      <div className="dtot__bar dtot__bar--find">
        {find}
        <div className="dtot__acts">
          <ExportButtons who={who} m={m} />
        </div>
      </div>
    </>
  );
}
