// One row of the vehicles table.
// Purpose: `VehicleTableRow` draws category and type, plate, driver, kilometres and the state badge of one vehicle.
// Does NOT: select a row (the caller's `onSelect` does) or read the store.
// Owner layer: renderer/pages/vehicles. Why: ported from main (screens/vehicles.ts renderRow, #348). Kilometres show
//   «ώρ.» for tracked vehicles (hours of the engine).
// Covering test: test/screens-assets.test.ts.
import type { CSSProperties } from 'react';
import type { AssetRow } from '../../../../core/assets/assets';
import { driverText, kmTxt, vehStatus } from '../../../../core/assets/vehicles';
import type { AppState } from '../../../../core/model/state';
import { cx } from '../../../shared/lib/cx';
import { Badge } from '../../../shared/ui';

/** The columns of the table, and its least width in px. */
export const VEHICLE_GRID = 'minmax(150px,1.5fr) 100px minmax(120px,1.2fr) 100px minmax(185px,1.3fr)';
export const VEHICLE_MIN_W = 645;

/** Props of `VehicleTableRow`. */
export interface VehicleTableRowProps {
  row: AssetRow;
  index: number;
  style: CSSProperties;
  selected: boolean;
  state: AppState;
  today: string;
  warnDays: number;
  onSelect: (key: string) => void;
}

/** One table row (absolute-positioned by the `VirtualList`). */
export function VehicleTableRow({
  row: r,
  index,
  style,
  selected,
  state,
  today,
  warnDays,
  onSelect,
}: VehicleTableRowProps) {
  const a = r.a;
  const st = vehStatus(a, r.cat, state.assetLog, today, warnDays);
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other tables
    <div
      key={r.key}
      className={cx('ptable__row op__row', index % 2 === 1 && 'is-odd', selected && 'is-sel')}
      style={{ ...style, gridTemplateColumns: VEHICLE_GRID }}
      role="row"
      tabIndex={0}
      aria-selected={selected}
      data-asset-row={r.key}
      onClick={() => onSelect(r.key)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onSelect(r.key);
      }}
    >
      <span data-tip={(r.cat?.name || '') + ' · ' + a.type}>
        {r.cat?.name ? r.cat.name + ' · ' : ''}
        <b>{a.type || '—'}</b>
      </span>
      <span className="num">
        <b>{a.plate || a.no}</b>
      </span>
      <span className={cx(!a.driver && 'muted')}>{a.driver ? driverText(state, a.driver) : '—'}</span>
      <span className="num">{kmTxt(a.km, r.cat)}</span>
      <span className="op__st">
        <Badge tone={st.tone} data-tip={st.tip || undefined}>
          {st.text}
        </Badge>
      </span>
    </div>
  );
}
