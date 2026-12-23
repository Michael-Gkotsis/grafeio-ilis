// One weapon row of the view «Ανά τύπο» of «Μητρώο όπλων»: tick box, seat, number, holder, state, next maintenance.
// Purpose: `WeaponLine` is the row the frame `TypeSplit` draws inside a rack group; a press selects the weapon (the side panel).
// Does NOT: select by itself (`onSelect`), tick by itself (`onToggle`) or read the store.
// Owner layer: renderer/pages/weapons. Why: PR 2.33; the type is not a column here (it is the chosen type at the left).
// Covering test: test/pr233-type-register.test.ts, test/screens-assets.test.ts.
import { memo } from 'react';
import { maintState, type AssetRow } from '../../../../../core/assets/assets';
import { dmy } from '../../../../../core/lib/dates';
import type { AssetCfg } from '../../../../../core/model/assets';
import type { AppState } from '../../../../../core/model/state';
import { cx } from '../../../../shared/lib/cx';
import { assetName } from '../../../../features/asset-edit';
import { seatOf } from '../../model/typeRegister';
import { HolderCell, StateBadges } from './AssetRows';

/** Columns: tick, seat, number, holder, state, next maintenance. */
export const LINE_GRID = '30px 60px 84px minmax(90px,1.4fr) 116px 96px';

/** Props of `WeaponLine`. */
export interface WeaponLineProps {
  row: AssetRow;
  selected: boolean;
  checked: boolean;
  state: Pick<AppState, 'people' | 'cadreList' | 'settings'>;
  cfg: AssetCfg;
  today: string;
  onSelect: (key: string) => void;
  onToggle: (key: string) => void;
}

/** The row. Memo: a press on one weapon draws again only the rows whose props changed. */
export const WeaponLine = memo(function WeaponLine(p: WeaponLineProps) {
  const { row: r, selected, checked, state, cfg, today, onSelect, onToggle } = p;
  const a = r.a;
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
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the click only stops the row from being selected */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the tick box inside has its own keys */}
      <span className="op__chk" onClick={(e) => e.stopPropagation()}>
        <input
          type="checkbox"
          checked={checked}
          aria-label={'Επιλογή ' + assetName(a)}
          onChange={() => onToggle(r.key)}
        />
      </span>
      <span>{seatOf(r)}</span>
      <span className="num">
        <b>{a.no}</b>
      </span>
      <HolderCell state={state} a={a} bold />
      <span className="op__st">
        <StateBadges a={a} today={today} warn={cfg.warnDays} />
      </span>
      <span className={cx('num', maintState(a, today, cfg.warnDays) === 'overdue' && 'mit__late')}>
        {a.maint?.next ? dmy(a.maint.next).slice(3) : '—'}
      </span>
    </div>
  );
});
