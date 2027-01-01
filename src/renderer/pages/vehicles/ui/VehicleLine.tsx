// One line of a vehicle: plate, type, kilometres, next maintenance with its bar, state.
// Purpose: `VehicleLine` draws one vehicle in 44 px; a press selects it (the card at the right).
// Does NOT: select by itself (the caller's `onSelect` does) or read the store.
// Owner layer: renderer/pages/vehicles. Why: new look. The driver is in the tip and in the card; under 1100 px the
//   kilometres leave the line, and with the card open the state too (a fault then colours its words; vehicleList.css).
// Covering test: test/screens-assets.test.ts, test/oximata-redesign.test.ts.
import { memo, type CSSProperties } from 'react';
import type { AssetRow } from '../../../../core/assets/assets';
import { driverText, kmTxt } from '../../../../core/assets/vehicles';
import type { AppState } from '../../../../core/model/state';
import { cx } from '../../../shared/lib/cx';
import { nextCell, stateWord, type NextCell } from '../model/words';

/** Props of `VehicleLine`. */
export interface VehicleLineProps {
  row: AssetRow;
  selected: boolean;
  state: AppState;
  today: string;
  warnDays: number;
  onSelect: (key: string) => void;
}

/** The next date or reading and the bar of the period that has passed. */
function Next({ next }: { next: NextCell | null }) {
  if (!next) return <span className="vehlist__next vehlist__none">—</span>;
  return (
    <span className={cx('vehlist__next', 'is-' + next.tone)} data-tip={next.tip}>
      <span className="vehlist__due">{next.text}</span>
      {next.frac !== null && (
        <span className="vbar" aria-hidden="true" style={{ '--vbar': next.frac } as CSSProperties} />
      )}
    </span>
  );
}

/** The line. Memo: a press on one vehicle draws again only the lines whose props changed. */
export const VehicleLine = memo(function VehicleLine(p: VehicleLineProps) {
  const { row: r, selected, state, today, warnDays, onSelect } = p;
  const a = r.a;
  const word = stateWord(a, state.assetLog, today);
  const fault = word.bad ? word.text + (a.why ? ': ' + a.why : '') : '';
  const typeTip = [a.type, a.driver ? 'οδηγός ' + driverText(state, a.driver) : '', fault].filter(Boolean).join(' · ');
  return (
    // biome-ignore lint/a11y/useSemanticElements: a div with an ARIA role as in the other tables
    <div
      className={cx('vehlist__row', selected && 'is-sel', word.bad && 'is-fault')}
      role="row"
      tabIndex={0}
      aria-selected={selected}
      data-asset-row={r.key}
      onClick={() => onSelect(r.key)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onSelect(r.key);
      }}
    >
      <b className="vehlist__plate" data-tip={a.plate || a.no}>
        {a.plate || a.no}
      </b>
      <span className="vehlist__type" data-tip={typeTip || undefined}>
        {a.type || '—'}
      </span>
      <span className="vehlist__km vehlist__wide">{kmTxt(a.km, r.cat)}</span>
      <Next next={nextCell(a, r.cat, today, warnDays)} />
      <span className={cx('vehlist__state', 'vehlist__wide')} data-tip={a.why || undefined}>
        {word.text}
      </span>
    </div>
  );
});
