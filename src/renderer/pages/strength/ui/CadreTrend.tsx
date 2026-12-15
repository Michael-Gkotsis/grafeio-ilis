// The chart «Στελέχη, οι τελευταίες 30 μέρες (08:00)»: Παρόντες and Απόντες for each day.
// Purpose: `CadreTrend` = the shared `LineChart` with two series. The default export so `CadreView` can load it on demand.
// Does NOT: count (the series come from `cadreSeries`) or fetch anything.
// Owner layer: renderer/pages/strength. Why: the chart kit is not in the first file of the app (shared/ui/charts/index.ts):
//   this file is loaded by `React.lazy` the first time the user opens «Στελέχη».
// Covering test: test/screens-strength-who.test.ts.
import { LineChart } from '../../../shared/ui/charts';
import type { CadreSeries } from '../model/cadreStrength';

/** Props of `CadreTrend`. */
export interface CadreTrendProps {
  series: CadreSeries;
  /** «08:00»: the moment the ΗΚΑΙ counts at. */
  time: string;
}

/** Two lines over the days, the end names and the tooltip of the kit. */
export default function CadreTrend({ series, time }: CadreTrendProps) {
  return (
    <LineChart
      title={'Στελέχη, οι τελευταίες ' + series.dates.length + ' μέρες (' + time + ')'}
      labels={series.labels}
      keys={['present', 'away']}
      series={[
        { key: 'present', name: 'Παρόντες', values: series.present },
        { key: 'away', name: 'Απόντες', values: series.away },
      ]}
      width={900}
      height={150}
    />
  );
}
