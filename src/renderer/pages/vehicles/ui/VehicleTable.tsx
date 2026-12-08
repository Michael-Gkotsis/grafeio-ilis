// The table of the «Οχήματα» screen, or the text that says why it is empty.
// Purpose: `VehicleTable` draws the rows (34 px) of the vehicles that pass the category, the search and the filter.
// Does NOT: hold state (model/useVehicles.tsx) or select by itself (the row calls `m.setSel`).
// Owner layer: renderer/pages/vehicles. Why: ported from main (screens/vehicles.ts VehiclesScreen, #348, #383).
// Covering test: test/oximata-redesign.test.ts, test/screens-assets.test.ts.
import { useCallback, type CSSProperties } from 'react';
import type { AssetRow } from '../../../../core/assets/assets';
import { Button, VirtualList, useViewportHeight } from '../../../shared/ui';
import { HEAD_H, ROW_H, type VehiclesModel } from '../model/useVehicles';
import { VEHICLE_GRID, VEHICLE_MIN_W, VehicleTableRow } from './VehicleRow';

/** The text under an empty table. */
function Empty({ m }: { m: VehiclesModel }) {
  return (
    <div className="ui-card empty">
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

/** The table, or the empty text. */
export function VehicleTable({ m }: { m: VehiclesModel }) {
  const height = useViewportHeight(300);
  const { state, today, cfg, sel } = m;
  const renderRow = useCallback(
    (r: AssetRow, i: number, style: CSSProperties) => (
      <VehicleTableRow
        key={r.key}
        row={r}
        index={i}
        style={style}
        selected={sel === r.key}
        state={state}
        today={today}
        warnDays={cfg.warnDays}
        onSelect={m.setSel}
      />
    ),
    [sel, state, cfg, today],
  );
  if (m.rows.length === 0) return <Empty m={m} />;
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other tables
    <div className="ptable op__table" role="table" aria-rowcount={m.rows.length}>
      <VirtualList
        className="op__body"
        scrollRef={m.body}
        items={m.rows}
        rowHeight={ROW_H}
        height={height}
        headHeight={HEAD_H}
        minWidth={VEHICLE_MIN_W}
        resetKey={m.cat + '|' + m.filter + '|' + m.dq}
        head={
          // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other tables
          // biome-ignore lint/a11y/useFocusableInteractive: frozen DOM, a div with role="row" as in the other tables
          <div className="ptable__head op__head" role="row" style={{ gridTemplateColumns: VEHICLE_GRID }}>
            <span>Είδος</span>
            <span>Πινακίδα</span>
            <span>Οδηγός</span>
            <span data-tip="Στα ερπυστριοφόρα μετρά ώρες κινητήρα («ώρ.»): αλλάζει από Ρυθμίσεις › Μητρώο οπλισμού και υλικού">
              Χλμ
            </span>
            <span>Κατάσταση</span>
          </div>
        }
        renderRow={renderRow}
      />
    </div>
  );
}
