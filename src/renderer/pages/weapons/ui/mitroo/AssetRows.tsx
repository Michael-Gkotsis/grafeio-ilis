// One row of the register table and its state badge.
// Purpose: `AssetTableRow` draws a weapon or an item of material in the table; `StateBadges` shows one label: the state
//   when it is not «Λειτουργικό», else the maintenance that is late or near, else «εμπόλεμη».
// Does NOT: select a row (the caller's `onSelect` does) or read the store.
// Owner layer: renderer/pages/weapons. Why: ported from main (screens/assets.ts, #346). One label only: the row is narrow.
// Covering test: test/screens-assets.test.ts.
import type { CSSProperties } from 'react';
import {
  holderOut,
  holderText,
  maintState,
  maintTxt,
  rowPlace,
  STATE_TXT,
  type AssetRow,
} from '../../../../../core/assets/assets';
import { dmy } from '../../../../../core/lib/dates';
import type { Asset, AssetCat, AssetCfg } from '../../../../../core/model/assets';
import type { AppState } from '../../../../../core/model/state';
import { cx } from '../../../../shared/lib/cx';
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
function HolderCell({ state, a }: { state: Pick<AppState, 'people' | 'cadreList'>; a: Asset }) {
  const out = holderOut(state, a.holder);
  const text = holderText(state, a.holder);
  return (
    <span className={cx(!a.holder && 'muted')} data-tip={text + (out ? ' · χρεωμένο σε άτομο εκτός δύναμης' : '')}>
      {a.holder ? (
        <>
          {text.replace(/ \((στέλεχος|άλλη μονάδα|φυσικό πρόσωπο)\)$/, '')}
          {a.holder.k !== 'person' ? (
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
      ) : (
        'αχρέωτο'
      )}
    </span>
  );
}

/** Props of `AssetTableRow`. */
export interface AssetTableRowProps {
  row: AssetRow;
  index: number;
  style: CSSProperties;
  grid: string;
  selected: boolean;
  state: Pick<AppState, 'people' | 'cadreList'>;
  cfg: AssetCfg;
  today: string;
  fields: AssetCat['fields'];
  onSelect: (key: string) => void;
}

/** One table row (absolute-positioned by the `VirtualList`). */
export function AssetTableRow({
  row: r,
  index,
  style,
  grid,
  selected,
  state,
  cfg,
  today,
  fields,
  onSelect,
}: AssetTableRowProps) {
  const a = r.a;
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other tables
    <div
      key={r.key}
      className={cx('ptable__row mit__row', index % 2 === 1 && 'is-odd', selected && 'is-sel')}
      style={{ ...style, gridTemplateColumns: grid }}
      role="row"
      tabIndex={0}
      aria-selected={selected}
      onClick={() => onSelect(r.key)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onSelect(r.key);
      }}
    >
      <span>{a.type || '—'}</span>
      <span className="num">
        <b>{a.no}</b>
        {(a.qty || 0) > 1 ? (
          <>
            {' '}
            <small className="muted">×{a.qty}</small>
          </>
        ) : (
          ''
        )}
      </span>
      <HolderCell state={state} a={a} />
      <span>{rowPlace(cfg, r) || '—'}</span>
      <span className="mit__st">
        <StateBadges a={a} today={today} warn={cfg.warnDays} />
      </span>
      <span className={cx('num', maintState(a, today, cfg.warnDays) === 'overdue' && 'mit__late')}>
        {a.maint?.next ? dmy(a.maint.next) : '—'}
      </span>
      {fields.map((f) => (
        <span key={f.id}>{a.extra?.[f.id] || '—'}</span>
      ))}
    </div>
  );
}
