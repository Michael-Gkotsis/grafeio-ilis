// One row of the register table and its state badge.
// Purpose: `AssetTableRow` draws a weapon or an item of material in the table (a tick box and 6 or 7 cells); `StateBadges` shows one label: the state
//   when it is not «Λειτουργικό», else the maintenance that is late or near, else «εμπόλεμη».
// Does NOT: select a row (the caller's `onSelect` does) or read the store.
// Owner layer: renderer/pages/weapons. Why: ported from main (screens/assets.ts, #346). One label only: the row is narrow.
// Covering test: test/screens-assets.test.ts.
import type { CSSProperties } from 'react';
import { holderOut, maintState, maintTxt, rowPlace, STATE_TXT, type AssetRow } from '../../../../../core/assets/assets';
import { dmy } from '../../../../../core/lib/dates';
import type { Asset, AssetCfg } from '../../../../../core/model/assets';
import type { AppState } from '../../../../../core/model/state';
import { cx } from '../../../../shared/lib/cx';
import { assetName, holderSaid } from '../../../../features/asset-edit';
import { sidesOf } from '../../../../shared/lib/functions';
import { Badge } from '../../../../shared/ui';

const stTone = (a: Asset): string => (a.state === 'ok' ? 'ok' : a.state === 'writeoff' ? 'outline' : 'bad');
const KIND_TXT: Record<string, string> = { cadre: 'στέλεχος', unit: 'άλλη μονάδα', ext: 'φυσ. πρόσωπο' };

/** The one state label of an item. */
export function StateBadges({ a, today, warn }: { a: Asset; today: string; warn: number }) {
  const m = maintState(a, today, warn);
  if (a.state !== 'ok')
    return (
      <Badge tone={stTone(a)} data-tip={a.why || undefined}>
        {STATE_TXT[a.state]}
      </Badge>
    );
  if (m === 'overdue')
    return (
      <Badge tone="bad" data-tip={'Η συντήρηση ήταν για ' + dmy(a.maint!.next!)}>
        καθυστέρηση
      </Badge>
    );
  if (m === 'soon')
    return (
      <Badge tone="warn" data-tip={'Επόμενη συντήρηση ' + dmy(a.maint!.next!)}>
        {maintTxt(a, today)}
      </Badge>
    );
  return (
    <Badge
      tone={a.warOnly ? 'outline' : 'ok'}
      data-tip={a.warOnly ? 'Λειτουργικό, μόνο σε εμπόλεμη περίοδο' : undefined}
    >
      {a.warOnly ? 'εμπόλεμη' : STATE_TXT.ok}
    </Badge>
  );
}

/** The «Χρεωμένο σε» cell. */
function HolderCell({
  state,
  a,
  bold,
}: {
  state: Pick<AppState, 'people' | 'cadreList' | 'settings'>;
  a: Asset;
  bold?: boolean;
}) {
  const out = holderOut(state, a.holder);
  const text = holderSaid(state, a.holder);
  return (
    <span className={cx(!a.holder && 'muted')} data-tip={text + (out ? ' · χρεωμένο σε άτομο εκτός δύναμης' : '')}>
      {a.holder && bold ? (
        <b>{holderBody(a, text, out, sidesOf(state.settings) === 'all')}</b>
      ) : a.holder ? (
        holderBody(a, text, out, sidesOf(state.settings) === 'all')
      ) : (
        'αχρέωτο'
      )}
    </span>
  );
}

/** The name of the holder, the kind when he is not a soldier, and «εκτός δύναμης». */
// The mark «στέλεχος» tells a cadre member from a soldier, so it needs both sides open.
function holderBody(a: Asset, text: string, out: boolean, both: boolean) {
  return (
    <>
      {text.replace(/ \((στέλεχος|άλλη μονάδα|φυσικό πρόσωπο)\)$/, '')}
      {a.holder && a.holder.k !== 'person' && (both || a.holder.k !== 'cadre') ? (
        <>
          {' '}
          <small className="muted">({KIND_TXT[a.holder.k]})</small>
        </>
      ) : (
        ''
      )}
      {out ? (
        <>
          {' '}
          <Badge tone="warn">εκτός δύναμης</Badge>
        </>
      ) : (
        ''
      )}
    </>
  );
}

/** Props of `AssetTableRow`. */
export interface AssetTableRowProps {
  row: AssetRow;
  index: number;
  style: CSSProperties;
  grid: string;
  selected: boolean;
  /** The row is ticked for a bulk action. */
  checked: boolean;
  /** Weapons (type, number, …) or material (category, item, serial, quantity, …). */
  weapon: boolean;
  state: Pick<AppState, 'people' | 'cadreList' | 'settings'>;
  cfg: AssetCfg;
  today: string;
  onSelect: (key: string) => void;
  onToggle: (key: string) => void;
}

/** The cells of a weapon row after the tick box. */
function WeaponCells({ r, state, cfg, today }: Pick<AssetTableRowProps, 'state' | 'cfg' | 'today'> & { r: AssetRow }) {
  const a = r.a;
  return (
    <>
      <span>{a.type || '—'}</span>
      <span className="num">
        <b>{a.no}</b>
      </span>
      <HolderCell state={state} a={a} bold />
      <span>{rowPlace(cfg, r) || '—'}</span>
      <span className="op__st">
        <StateBadges a={a} today={today} warn={cfg.warnDays} />
      </span>
      <span className={cx('num', maintState(a, today, cfg.warnDays) === 'overdue' && 'mit__late')}>
        {a.maint?.next ? dmy(a.maint.next).slice(3) : '—'}
      </span>
    </>
  );
}

/** The cells of a material row after the tick box. */
function MaterialCells({
  r,
  state,
  cfg,
  today,
}: Pick<AssetTableRowProps, 'state' | 'cfg' | 'today'> & { r: AssetRow }) {
  const a = r.a;
  return (
    <>
      <span>{r.cat?.name || '—'}</span>
      <span>
        <b>{a.type || '—'}</b>
      </span>
      <span className="num">{a.no || '—'}</span>
      <span className="num">{a.qty || 1}</span>
      <HolderCell state={state} a={a} />
      <span>{rowPlace(cfg, r) || '—'}</span>
      <span className="op__st">
        <StateBadges a={a} today={today} warn={cfg.warnDays} />
      </span>
    </>
  );
}

/** One table row (absolute-positioned by the `VirtualList`). */
export function AssetTableRow(p: AssetTableRowProps) {
  const { row: r, index, style, grid, selected, checked, weapon, onSelect, onToggle } = p;
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other tables
    <div
      key={r.key}
      className={cx('ptable__row op__row', index % 2 === 1 && 'is-odd', selected && 'is-sel')}
      style={{ ...style, gridTemplateColumns: grid }}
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
          aria-label={'Επιλογή ' + assetName(r.a)}
          onChange={() => onToggle(r.key)}
        />
      </span>
      {weapon ? <WeaponCells r={r} {...p} /> : <MaterialCells r={r} {...p} />}
    </div>
  );
}

/** The «Χρεωμένο σε» cell, also used by the rows of the view «Ανά τύπο» (WeaponLine.tsx). */
export { HolderCell };
