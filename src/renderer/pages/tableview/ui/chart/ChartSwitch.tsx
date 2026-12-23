// The switch «Πίνακας | Γράφημα» at the right end of the bar, or of the line of the compared things.
//
// Purpose: `ChartSwitch`.
// Does NOT: draw the chart (ChartView, loaded only when it is asked).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-chart-screen.test.ts.
import { Segmented } from '../../../../shared/ui';
import type { TableviewModel } from '../../model/useTableview';
import type { Shown } from '../../model/useTable';
import { OpenAs } from '../OpenAs';

/** The two ways to look at the answer. */
export function ChartSwitch({ m, shown }: { m: TableviewModel; shown: Shown | null }) {
  const { chart } = m;
  return (
    <span className="tv__look">
      <Segmented
        label="Πώς φαίνεται"
        value={chart.on ? 'chart' : 'table'}
        onChange={(v) => chart.show(v === 'chart')}
        items={[
          { value: 'table', label: 'Πίνακας' },
          { value: 'chart', label: 'Γράφημα' },
        ]}
      />
      <OpenAs m={m} shown={shown} />
    </span>
  );
}
