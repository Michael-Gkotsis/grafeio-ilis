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
import { offered, setTurned } from '../model/edit';
import { periodLabel } from '../model/period';
import type { Shown } from '../model/useTable';
import type { SetupKey, TableviewModel } from '../model/useTableview';

interface Entry {
  tab: SetupKey;
  label: string;
  value: string;
}

/** The bar; nothing to set on a unit with no soldiers. */
export function Bar({ m, shown, empty }: { m: TableviewModel; shown: Shown | null; empty: boolean }) {
  const { state, today } = useStore();
  const { def } = m;
  const offer = offered(state, def.row, m.allOffices);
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
  const open = m.panel?.k === 'setup' ? m.panel.tab : null;
  if (empty) return null;
  return (
    <div className="tv__tools">
      {entries.map((e) => (
        <Button
          key={e.tab}
          variant="outline"
          className="tv__tool"
          data-tool={e.tab}
          aria-expanded={open === e.tab}
          onClick={() => m.toggle(e.tab)}
        >
          {e.label} <b>{e.value}</b>
          <span className="tv__chev" aria-hidden="true" />
        </Button>
      ))}
      {turnable(def, shown?.answer) && (
        <Button
          variant="outline"
          className="tv__tool"
          aria-pressed={!!def.turned}
          onClick={() => m.setup.change((d) => setTurned(d, !d.turned))}
        >
          Γραμμές ⇄ Στήλες
        </Button>
      )}
    </div>
  );
}
