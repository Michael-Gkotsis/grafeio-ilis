// The bar above the table: a button for each thing the user can set.
//
// Purpose: `Bar` = «Γραμμές», «Στήλες», «Φίλτρα», «Ταξινόμηση», «Περίοδος» and «Γραμμές ⇄ Στήλες».
// Does NOT: change the table itself, except turning it.
// Owner layer: renderer/pages/tableview.
// Why: each button says what is set now, so the table can be read without opening anything.
// Covering test: test/tableview-setup.test.ts.
import { useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { filterWords, rowWords, sortWords, turnable } from '../model/barWords';
import { offeredFor, setTurned } from '../model/edit';
import { periodLabel } from '../model/period';
import type { Shown } from '../model/useTable';
import type { SetupKey, TableviewModel } from '../model/useTableview';
import { ChartSwitch } from './chart/ChartSwitch';

interface Entry {
  tab: SetupKey;
  label: string;
  value: string;
}

/** The bar; nothing to set on a unit with no soldiers. */
export function Bar({ m, shown, empty }: { m: TableviewModel; shown: Shown | null; empty: boolean }) {
  const { state, today } = useStore();
  const { def } = m;
  const offer = offeredFor(state, def, m.allOffices);
  const own = def.own ?? [];
  const inTable = [...offer, ...own].filter((c) => def.cols.includes(c.id)).length;
  const columns = inTable + ' από ' + (offer.length + own.length);
  const entries: Entry[] = [
    { tab: 'rows', label: 'Γραμμές', value: rowWords(def, m.allOffices, state) },
    { tab: 'cols', label: 'Στήλες', value: columns },
    { tab: 'filters', label: 'Φίλτρα', value: filterWords(def) },
    { tab: 'sort', label: 'Ταξινόμηση', value: sortWords(state, def) },
    { tab: 'period', label: 'Περίοδος', value: periodLabel(def.period, today) },
  ];
  // a comparison has its own order, and periods are in the headings
  const shownEntries = entries.filter(
    (e) => !(def.cmp && e.tab === 'sort') && !(def.cmp?.by === 'period' && e.tab === 'period'),
  );
  const open = m.panel?.k === 'setup' ? m.panel.tab : null;
  if (empty) return null;
  return (
    <div className="tv__tools">
      {shownEntries.map((e) => {
        // while comparing, the rows are the compared things
        const tab = def.cmp && e.tab === 'rows' ? 'compare' : e.tab;
        return (
          <Button
            key={e.tab}
            variant="outline"
            className="tv__tool"
            data-tool={e.tab}
            aria-expanded={open === tab}
            onClick={() => m.toggle(tab)}
          >
            {e.label} <b>{e.value}</b>
            <span className="tv__chev" aria-hidden="true" />
          </Button>
        );
      })}
      {!m.chart.on && turnable(def, shown?.answer) && (
        <Button
          variant="outline"
          className="tv__tool"
          aria-pressed={!!def.turned}
          onClick={() => m.setup.change((d) => setTurned(d, !d.turned))}
        >
          Γραμμές ⇄ Στήλες
        </Button>
      )}
      {!def.cmp && (
        <Button
          variant="outline"
          className="tv__tool"
          data-tool="compare"
          aria-expanded={open === 'compare'}
          onClick={() => m.toggle('compare')}
        >
          Σύγκριση…
        </Button>
      )}
      {/* while comparing, the line of the compared things holds it (CompareLine) */}
      {!def.cmp && <ChartSwitch chart={m.chart} />}
    </div>
  );
}
