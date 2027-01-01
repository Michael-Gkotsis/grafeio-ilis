// The one list of «Οχήματα»: column titles, a band for each kind and the vehicles under it.
// Purpose: `VehicleList` draws the bands (a press closes or opens one) and the lines, and keeps the chosen one in view.
// Does NOT: hold state (model/useVehicleList.ts) or order the rows (model/vehicleList.ts).
// Owner layer: renderer/pages/vehicles. Why: new look: all vehicles in one place, urgent first in each kind.
// Covering test: test/oximata-redesign.test.ts, test/screens-assets.test.ts.
import { useEffect } from 'react';
import { cx } from '../../../shared/lib/cx';
import { Button } from '../../../shared/ui';
import type { VehiclesModel } from '../model/useVehicles';
import type { VehicleBand } from '../model/vehicleList';
import { VehicleLine } from './VehicleLine';

/** The text of an empty list. */
function Empty({ m }: { m: VehiclesModel }) {
  return (
    <div className="empty">
      {m.vrows.length === 0 ? 'Δεν υπάρχει ακόμα όχημα. Πάτα «+ Νέο όχημα».' : 'Κανένα όχημα δεν ταιριάζει.'}
      {m.vrows.length > 0 && (
        <>
          {' '}
          <Button variant="link" onClick={m.clear}>
            Καθάρισε αναζήτηση και φίλτρα
          </Button>
        </>
      )}
    </div>
  );
}

function Band({ m, b }: { m: VehiclesModel; b: VehicleBand }) {
  const { list, state, today, cfg, sel, setSel } = m;
  const open = list.isOpen(b);
  const limit = list.limitOf(b);
  return (
    <>
      <button type="button" className="vehlist__band" aria-expanded={open} onClick={() => list.toggle(b)}>
        <b>
          {!open && '▸ '}
          {b.title}
        </b>
        <span>{b.note}</span>
      </button>
      {open &&
        b.rows
          .slice(0, limit)
          .map((r) => (
            <VehicleLine
              key={r.key}
              row={r}
              selected={sel === r.key}
              state={state}
              today={today}
              warnDays={cfg.warnDays}
              onSelect={setSel}
            />
          ))}
      {open && b.rows.length > limit && (
        <Button variant="link" size="sm" className="vehlist__more" onClick={() => list.more(b)}>
          Δείξε κι άλλα ({b.rows.length - limit})
        </Button>
      )}
    </>
  );
}

/** The list. */
export function VehicleList({ m }: { m: VehiclesModel }) {
  const { sel } = m;
  // ↑/↓ moves the selection: keep the chosen row in view
  useEffect(() => {
    if (sel)
      document.querySelector('[data-asset-row="' + sel.replace(/"/g, '') + '"]')?.scrollIntoView({ block: 'nearest' });
  }, [sel]);
  const empty = m.vrows.length === 0 || (m.rows.length === 0 && (!!m.filter || !!m.dq.trim()));
  return (
    <div className="ui-card vehlist">
      {empty ? (
        <Empty m={m} />
      ) : (
        // biome-ignore lint/a11y/useSemanticElements: a div with an ARIA role as in the other tables
        <div role="table" aria-label="Οχήματα">
          {/* biome-ignore lint/a11y/useSemanticElements: as above */}
          {/* biome-ignore lint/a11y/useFocusableInteractive: the title row is not interactive */}
          <div className="vehlist__head" role="row">
            <span>Πινακίδα</span>
            <span>Τύπος</span>
            <span
              className={cx('vehlist__km', 'vehlist__wide')}
              data-tip="Στα ερπυστριοφόρα μετρά ώρες κινητήρα («ώρ.»): αλλάζει από Ρυθμίσεις › Μητρώο οπλισμού και υλικού"
            >
              Χλμ
            </span>
            <span>Επόμενη συντήρηση</span>
            <span className="vehlist__wide">Κατάσταση</span>
          </div>
          {m.list.bands.map((b) => (
            <Band key={b.key} m={m} b={b} />
          ))}
        </div>
      )}
    </div>
  );
}
