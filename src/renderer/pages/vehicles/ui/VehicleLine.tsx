// One line of a vehicle in the view «Ανά τύπο» of «Οχήματα».
// Purpose: `VehicleLine` draws plate, type, driver, kilometres and the state badge of one vehicle; a press selects it (side panel).
// Does NOT: select by itself (the caller's `onSelect` does) or read the store.
// Owner layer: renderer/pages/vehicles. Why: PR 2.34 (Michael Q13 = A). Kilometres show «ώρ.» for tracked vehicles (hours of the engine).
// Covering test: test/screens-assets.test.ts, test/oximata-redesign.test.ts, test/pr234-type-vehicles.test.ts.
import { memo } from 'react';
import type { AssetRow } from '../../../../core/assets/assets';
import { driverText, kmTxt, vehStatus } from '../../../../core/assets/vehicles';
import type { AppState } from '../../../../core/model/state';
import { cx } from '../../../shared/lib/cx';
import { Badge } from '../../../shared/ui';

/** Columns: plate, type, driver, kilometres, state. */
export const LINE_GRID = '90px minmax(80px,1.1fr) minmax(80px,1fr) 80px minmax(130px,1.2fr)';

/** The column titles. */
export const LINE_HEAD = (
  // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other tables
  // biome-ignore lint/a11y/useFocusableInteractive: frozen DOM, a div with role="row" as in the other tables
  <div className="ptable__head op__head" role="row" style={{ gridTemplateColumns: LINE_GRID }}>
    <span>Πινακίδα</span>
    <span>Είδος</span>
    <span>Οδηγός</span>
    <span data-tip="Στα ερπυστριοφόρα μετρά ώρες κινητήρα («ώρ.»): αλλάζει από Ρυθμίσεις › Μητρώο οπλισμού και υλικού">
      Χλμ
    </span>
    <span>Κατάσταση</span>
  </div>
);

/** Props of `VehicleLine`. */
export interface VehicleLineProps {
  row: AssetRow;
  selected: boolean;
  state: AppState;
  today: string;
  warnDays: number;
  onSelect: (key: string) => void;
}

/** The line. Memo: a press on one vehicle draws again only the lines whose props changed. */
export const VehicleLine = memo(function VehicleLine(p: VehicleLineProps) {
  const { row: r, selected, state, today, warnDays, onSelect } = p;
  const a = r.a;
  const st = vehStatus(a, r.cat, state.assetLog, today, warnDays);
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other tables
    <div
      className={cx('ptable__row op__row', selected && 'is-sel')}
      style={{ gridTemplateColumns: LINE_GRID }}
      role="row"
      tabIndex={0}
      aria-selected={selected}
      data-asset-row={r.key}
      onClick={() => onSelect(r.key)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onSelect(r.key);
      }}
    >
      <span className="num">
        <b>{a.plate || a.no}</b>
      </span>
      <span data-tip={(r.cat?.name || '') + ' · ' + a.type}>{a.type || '—'}</span>
      <span className={cx(!a.driver && 'muted')}>{a.driver ? driverText(state, a.driver) : '—'}</span>
      <span className="num">{kmTxt(a.km, r.cat)}</span>
      <span className="op__st">
        <Badge tone={st.tone} data-tip={st.tip || undefined}>
          {st.text}
        </Badge>
      </span>
    </div>
  );
});
