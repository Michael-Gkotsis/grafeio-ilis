// The list of «Μητρώο όπλων» and «Υλικό»: a virtual table with a band for each rack or category.
// Purpose: `RegistryList` draws the head, the bands (fold button and tick box) and the rows of the open bands, or the card
//   that says why there are none.
// Does NOT: hold state (model/useRegistry.tsx), order the lines (model/registryLines.ts) or write anything.
// Owner layer: renderer/pages/weapons. Why: new look, steps 3 and 4: one list for weapons and material, rows of the same
//   height, so 500 items cost no more than one screen of rows.
// Covering test: test/oplismos-redesign.test.ts, test/pr233-register-view.test.ts, test/screens-assets.test.ts.
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { rowPlace, type AssetRow } from '../../../../../core/assets/assets';
import { assetName } from '../../../../features/asset-edit';
import { cx } from '../../../../shared/lib/cx';
import { dutyShows } from '../../../../shared/lib/dutyShows';
import { Button, VirtualList } from '../../../../shared/ui';
import type { RegLine } from '../../model/registryLines';
import { HEAD_H, type RegistryModel } from '../../model/useRegistry';
import { ALL_TYPES, seatOf } from '../../model/typeRegister';
import { HolderName, nowText } from './RegistryCells';

/** The text when there are no rows. */
export function Empty({ m }: { m: RegistryModel }) {
  const weapon = m.mode === 'weapon';
  if (m.mine.length === 0)
    return (
      <div className="ui-card empty">
        {weapon
          ? 'Το μητρώο είναι άδειο. Τα όπλα που γράφεις στην καρτέλα «Όπλα ανά άτομο» εμφανίζονται εδώ μόνα τους· για άλλα όπλα πάτα «+ Νέο όπλο».'
          : 'Δεν υπάρχει υλικό ακόμα. Πάτα «+ Νέο υλικό».'}
      </div>
    );
  return (
    <div className="ui-card empty">
      Κανένα είδος δεν ταιριάζει.{' '}
      <Button variant="link" onClick={m.clear}>
        Καθάρισε αναζήτηση και φίλτρα
      </Button>
    </div>
  );
}

/** A tick box for a set of rows: on when all are ticked; a press ticks or unticks them all. */
function TickRows({ rows, m, label }: { rows: AssetRow[]; m: RegistryModel; label: string }) {
  const on = rows.length > 0 && rows.every((r) => m.chk.has(r.key));
  return (
    <input
      type="checkbox"
      className="ui-check"
      checked={on}
      disabled={!rows.length}
      aria-label={label}
      onChange={() =>
        m.setChk((s) => {
          const n = new Set(s);
          for (const r of rows) {
            if (on) n.delete(r.key);
            else n.add(r.key);
          }
          return n;
        })
      }
    />
  );
}

/** The column titles. */
function head(m: RegistryModel, all: AssetRow[]) {
  const weapon = m.mode === 'weapon';
  return (
    // biome-ignore lint/a11y/useSemanticElements: a div with an ARIA role
    // biome-ignore lint/a11y/useFocusableInteractive: a div with role="row"
    <div className="wtab__head" role="row">
      <span>
        <TickRows rows={all} m={m} label="Επιλογή όλων" />
      </span>
      {weapon ? (
        <>
          <span>Αριθμός</span>
          <span className="reg__pos">Θέση</span>
          <span>Χρεωμένο σε</span>
          <span>Τώρα</span>
        </>
      ) : (
        <>
          <span>Είδος</span>
          <span>Αριθμός</span>
          <span className="reg__holder">Χρεωμένο σε</span>
          <span className="reg__pos">Θέση</span>
          <span>Κατάσταση</span>
        </>
      )}
    </div>
  );
}

/** One weapon or item. */
function Row({ r, m, style }: { r: AssetRow; m: RegistryModel; style: CSSProperties }) {
  const a = r.a;
  const weapon = m.mode === 'weapon';
  const checked = m.chk.has(r.key);
  const t = nowText(m.now(r), a, {
    today: m.today,
    warn: m.cfg.warnDays,
    noDuty: !dutyShows(m.state.settings).guard,
  });
  const qty = (a.qty || 1) > 1 ? a.qty + ' τεμάχια' : '';
  const pos = (
    <span className="reg__pos" data-tip={rowPlace(m.cfg, r) || undefined}>
      {weapon ? seatOf(r) : rowPlace(m.cfg, r)}
    </span>
  );
  return (
    // biome-ignore lint/a11y/useSemanticElements: a div with an ARIA role
    <div
      className={cx('wtab__row', m.sel === r.key && 'is-sel', checked && 'is-ticked')}
      style={style}
      role="row"
      tabIndex={0}
      aria-selected={m.sel === r.key}
      data-asset-row={r.key}
      onClick={() => m.setSel(r.key)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') m.setSel(r.key);
      }}
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the click only stops the row from being selected */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the tick box inside has its own keys */}
      <span onClick={(e) => e.stopPropagation()}>
        <input
          type="checkbox"
          className="ui-check"
          checked={checked}
          aria-label={'Επιλογή ' + assetName(a)}
          onChange={() => m.toggle(r.key)}
        />
      </span>
      {weapon ? (
        <>
          <span className="reg__no" data-tip={[a.type, a.no].filter(Boolean).join(' ')}>
            <b>{a.no || '—'}</b>
            {m.tr.type === ALL_TYPES && <small>{a.type}</small>}
          </span>
          {pos}
          <span>
            <HolderName state={m.state} a={a} />
          </span>
        </>
      ) : (
        <>
          <span data-tip={[a.type, qty].filter(Boolean).join(', ')}>
            <b>{a.type || '—'}</b>
          </span>
          <span className="reg__num">{[a.no, qty].filter(Boolean).join(' · ') || '—'}</span>
          <span className="reg__holder">
            <HolderName state={m.state} a={a} />
          </span>
          {pos}
        </>
      )}
      <span className={cx('reg__now', t.tone && 'reg__now--' + t.tone)} data-tip={t.tip !== t.word ? t.tip : undefined}>
        <b>{t.word}</b> {t.rest}
      </span>
    </div>
  );
}

/** A band: tick box, fold button, name and numbers. */
function Band({ line, m, style }: { line: RegLine & { t: 'band' }; m: RegistryModel; style: CSSProperties }) {
  const { g, open, note } = line;
  return (
    <div className="reg__band" style={style}>
      <TickRows rows={g.rows} m={m} label={'Επιλογή όλων: ' + g.title} />
      <button type="button" className="reg__fold" aria-expanded={open} onClick={() => m.toggleBand(g)}>
        <span aria-hidden="true">{open ? '▾' : '▸'}</span>
        <b>{g.title}</b>
        <span>{note}</span>
      </button>
    </div>
  );
}

/** The table, or the empty text. `box` is measured by the caller (the card next to it has the same height). */
export function RegistryList({
  m,
  box,
  extra,
}: {
  m: RegistryModel;
  box: { ref: RefObject<HTMLDivElement>; height: number };
  extra?: ReactNode;
}) {
  const weapon = m.mode === 'weapon';
  const all = m.lines.flatMap((l) => (l.t === 'band' ? l.g.rows : []));
  if (m.rows.length === 0)
    return (
      <div ref={box.ref}>
        <Empty m={m} />
        {extra}
      </div>
    );
  return (
    // biome-ignore lint/a11y/useSemanticElements: a div with an ARIA role
    <div
      ref={box.ref}
      className={cx('ptable wtab reg__table', weapon ? 'reg__table--wpn' : 'reg__table--mat')}
      role="table"
      aria-rowcount={m.rows.length}
    >
      <VirtualList
        className="weapons__body"
        scrollRef={m.body}
        items={m.lines}
        rowHeight={m.rowH}
        height={box.height}
        headHeight={HEAD_H}
        head={head(m, all)}
        resetKey={[m.mode, m.tr.type, m.cat, m.filter, m.dq, m.types.join(',')].join('|')}
        renderRow={(l: RegLine, _i: number, style: CSSProperties) =>
          l.t === 'band' ? (
            <Band key={'band ' + l.g.key} line={l} m={m} style={style} />
          ) : (
            <Row key={l.r.key} r={l.r} m={m} style={style} />
          )
        }
      />
    </div>
  );
}
