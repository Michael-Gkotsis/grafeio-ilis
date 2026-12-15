// The main card of the page of a measure: the big number, the change, the blue sentence and the chart (mockup A2).
//
// Purpose: `MeasureMain` draws the number WITH its day («15/12»), the change and the context, the blue sentence
//   (`infoSentence`), the line of the days with the compare line and the limit on the ONE scale of `domainOf`, and
//   «Αλλαγή από την 1η του μήνα» (a measure per day). A measure per period with months shows columns per month.
// Does NOT: ask (MeasurePage.tsx) or choose what to compare.
// Owner layer: renderer/pages/analyses. Why: no answer = «Χωρίς στοιχεία», never a line of zeros; a percent axis is 0–100.
// Covering test: test/analyses-home-screen.test.ts.
import type { MeasureDef } from '../../../../core/analytics/defs';
import { sameDaysBefore } from '../../../../core/analytics/measureUse';
import type { DayRange } from '../../../../core/analytics/types';
import { cx } from '../../../shared/lib/cx';
import { ColumnChart, LineChart, fmtNum } from '../../../shared/ui/charts';
import { rangeName, type PageData } from '../model/measurePage';
import { domainOf, lastLabel, limitText } from '../model/measureView';
import { DeltaBars } from './DeltaBars';

/** The card. */
export function MeasureMain({ def, d, range }: { def: MeasureDef; d: PageData; range: DayRange }) {
  const f = d.facts;
  const unit = d.unit;
  const last = f.points[f.points.length - 1];
  const limit = def.limit;
  const labels = f.points.map((p) => p.label);
  const values = f.points.map((p) => p.v);
  const dom = domainOf([...values, ...(d.compare ?? []).flatMap((v) => (v == null ? [] : [v]))], unit, limit?.value);
  const series = [
    { key: 'cur', name: rangeName(range), values },
    ...(d.compare ? [{ key: 'cmp', name: rangeName(sameDaysBefore(range)), values: d.compare }] : []),
  ];
  return (
    <section className="an__mmain">
      <div className="an__big">
        <span className="an__big-day">
          {f.ready && f.value != null && last ? last.label : f.def.per === 'period' ? 'στο διάστημα' : ''}
        </span>
        <span className="an__big-num">
          {!f.ready ? '…' : f.value == null ? 'Χωρίς στοιχεία' : fmtNum(f.value) + unit}
        </span>
        {d.change && <span className={cx('an__mcard-change', 'is-' + d.change.tone)}>{d.change.words}</span>}
      </div>
      {f.ready && f.value != null && <p className="an__info">{d.info}</p>}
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
