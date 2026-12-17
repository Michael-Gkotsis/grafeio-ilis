// The chart card of the page of a measure (mockup B, second row): the line of the days or the columns per month.
//
// Purpose: `MeasureChart` draws the line of a per-day measure with its compare line and the limit on the ONE scale of
//   `domainOf`, then «Αλλαγή από …» (`DeltaBars`); a period of two or more months shows columns per month. It draws nothing
//   (not even an empty card) when the measure has no chart to show.
// Does NOT: ask (MeasurePage.tsx) or draw the number (ui/MeasureMain.tsx).
// Owner layer: renderer/pages/analyses. Why: both charts use the same scale rule; a percent axis is 0–100.
// Covering test: test/analyses-home-screen.test.ts.
import type { MeasureDef } from '../../../../core/analytics/defs';
import { sameDaysBefore } from '../../../../core/analytics/measureUse';
import type { DayRange } from '../../../../core/analytics/types';
import { ColumnChart, LineChart } from '../../../shared/ui/charts';
import { rangeName, type PageData } from '../model/measurePage';
import { domainOf, lastLabel, limitText } from '../model/measureView';
import { DeltaBars } from './DeltaBars';

/** True when the card has something to draw. */
export const hasChart = (def: MeasureDef, d: PageData): boolean =>
  (def.per === 'day' && d.facts.points.length >= 1) || !!d.months;

/** The card (null when `hasChart` is false). */
export function MeasureChart({ def, d, range }: { def: MeasureDef; d: PageData; range: DayRange }) {
  if (!hasChart(def, d)) return null;
  const f = d.facts;
  const unit = d.unit;
  const limit = def.limit;
  const labels = f.points.map((p) => p.label);
  const values = f.points.map((p) => p.v);
  const dom = domainOf([...values, ...(d.compare ?? []).flatMap((v) => (v == null ? [] : [v]))], unit, limit?.value);
  const series = [
    { key: 'cur', name: rangeName(range), values },
    ...(d.compare ? [{ key: 'cmp', name: rangeName(sameDaysBefore(range)), values: d.compare }] : []),
  ];
  return (
    <section className="an__mmain an__mchart">
      {f.def.per === 'day' && f.points.length >= 2 && (
        <LineChart
          labels={labels}
          series={series}
          unit={unit}
          yMax={dom.max}
          endDay={!d.compare}
          reference={limit ? { value: limit.value, label: 'όριο ' + limitText(limit.value, unit) } : undefined}
          width={620}
          height={230}
        />
      )}
      {f.def.per === 'day' && f.points.length === 1 && (
        <p className="an__note">{lastLabel(f.points[0], unit)} · μία μέρα, δεν υπάρχει γραμμή.</p>
      )}
      {d.months && (
        <ColumnChart
          categories={d.months.rows.map((r) => r.label)}
          series={[{ key: 'm', name: def.name, values: d.months.rowTotals }]}
          width={560}
          height={220}
        />
      )}
      {f.def.per === 'day' && d.since.length >= 2 && (
        <>
          <p className="an__sub">
            Αλλαγή από τις {f.points[0].label}
            {unit ? ', μονάδες' : ''}
          </p>
          <DeltaBars points={d.since} good={def.good} />
        </>
      )}
    </section>
  );
}
