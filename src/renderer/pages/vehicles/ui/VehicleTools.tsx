// The tool row of the «Οχήματα» screen: search, the menu «Κατάσταση» and the count.
// Purpose: `VehicleTools` draws the row under the strip.
// Does NOT: hold state (model/useVehicles.tsx) or filter (the model does).
// Owner layer: renderer/pages/vehicles. Why: ported from main (screens/vehicles.ts VehiclesScreen, #383, Michael 24/11).
// Covering test: test/oximata-redesign.test.ts.
import { MenuBtn, type MenuItem } from '../../../widgets/registry-kit';
import type { VehiclesModel } from '../model/useVehicles';
import { filterList } from '../model/view';

/** The row. */
export function VehicleTools({ m }: { m: VehiclesModel }) {
  const { filter, setFilter, vrows, rows, kpis, cfg } = m;
  const states = filterList(kpis, cfg.warnDays);
  const items: MenuItem[] = states.map(([f, l, n]) => ({
    label: (
      <>
        <span>{l}</span>
        <span className="muted">{n}</span>
      </>
    ),
    on: filter === f,
    fn: () => setFilter(filter === f ? '' : f),
  }));
  const n = rows.length;
  return (
    <div className="op__tools">
      <input
        type="search"
        className="ui-input op__search"
        aria-label="Αναζήτηση οχημάτων"
        placeholder="Πινακίδα, τύπος, οδηγός (χωρίς τόνους)"
        value={m.q}
        onChange={(e) => m.setQ(e.target.value)}
      />
      {/* biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other filter rows */}
      <div className="op__chips" role="group" aria-label="Φίλτρα οχημάτων">
        <MenuBtn
          variant="outline"
          size="sm"
          pressed={!!filter}
          label={'Κατάσταση' + (filter ? ': ' + (states.find((x) => x[0] === filter)?.[1] || '') : '')}
          items={items}
        />
      </div>
      <span className="op__count">
        {n === vrows.length ? n + (n === 1 ? ' όχημα' : ' οχήματα') : n + ' από ' + vrows.length}
      </span>
    </div>
  );
}
