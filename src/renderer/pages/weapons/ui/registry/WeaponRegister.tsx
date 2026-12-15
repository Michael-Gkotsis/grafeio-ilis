// The tab «Μητρώο όπλων» in the look «Ανά τύπο» (PR 2.33, Michael Q13 = A): types at the left, racks at the right, side panel.
// Purpose: `WeaponRegister` gives the frame `TypeSplit` its types (with their numbers), the groups by rack of the chosen type,
//   the weapon rows, the tick boxes of the bulk bar, and the side card (`AssetCard`) of the chosen weapon.
// Does NOT: hold state (model/useRegistry.tsx, model/useTypeRegister.ts), count (model/typeRegister.ts) or run a command (the dialogs do).
// Owner layer: renderer/pages/weapons. Why: «how many G3A3 are free» and «what is in rack E» in one look; only the rows of the open
//   racks of one type are drawn.
// Covering test: test/pr233-type-register.test.ts, test/screens-assets.test.ts.
import { useCallback, useEffect, useMemo } from 'react';
import type { AssetRow } from '../../../../../core/assets/assets';
import { TypeSplit, type SplitGroup, type SplitType } from '../../../../widgets/registry-kit';
import type { RegistryModel } from '../../model/useRegistry';
import { groupNote, NO_RACK_KEY, typeNote, type RackGroup } from '../../model/typeRegister';
import { AssetCard } from './AssetCard';
import { Empty } from './RegistryTable';
import { LINE_GRID, WeaponLine } from './WeaponLine';

/** A tick box for a set of rows: on when all are ticked; a press ticks or unticks them all. */
function TickRows({ rows, m, label }: { rows: AssetRow[]; m: RegistryModel; label: string }) {
  const on = rows.length > 0 && rows.every((r) => m.chk.has(r.key));
  return (
    <span className="op__chk">
      <input
        type="checkbox"
        checked={on}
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
    </span>
  );
}

/** The title of the chosen type, with its numbers and the tick box of all its weapons. */
function TypeHead({ m, rows }: { m: RegistryModel; rows: AssetRow[] }) {
  const stat = m.tr.stats.find((s) => s.key === m.tr.type);
  if (!stat) return null;
  return (
    <div className="tsplit__ghead tsplit__thead">
      <TickRows rows={rows} m={m} label={'Επιλογή όλων των ' + stat.title} />
      <b>{stat.title}</b>
      <small>{typeNote(stat)}</small>
    </div>
  );
}

/** The column titles. */
const COLUMNS = (
  // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with an ARIA role as in the other tables
  // biome-ignore lint/a11y/useFocusableInteractive: frozen DOM, a div with role="row" as in the other tables
  <div className="ptable__head op__head" role="row" style={{ gridTemplateColumns: LINE_GRID }}>
    <span />
    <span>Θέση</span>
    <span>Αριθμός</span>
    <span>Χρεωμένο σε</span>
    <span>Κατάσταση</span>
    <span>Επόμ. συντ.</span>
  </div>
);

/** The tab. */
export function WeaponRegister({ m }: { m: RegistryModel }) {
  const { tr, state, cfg, today, sel, chk, toggle, setSel, cur } = m;
  const typeRows = useMemo(() => tr.groups.flatMap((g) => g.rows), [tr.groups]);
  const types: SplitType[] = useMemo(
    () => tr.stats.map((s) => ({ key: s.key, title: s.title, note: typeNote(s) })),
    [tr.stats],
  );
  const groups: SplitGroup<AssetRow>[] = tr.groups.map((g: RackGroup) => ({
    key: g.key,
    title: g.title,
    note: groupNote(g, g.key === NO_RACK_KEY),
    rows: g.rows,
    open: tr.isOpen(g),
    limit: tr.limitOf(g),
    lead: <TickRows rows={g.rows} m={m} label={'Επιλογή όλων: ' + g.title} />,
  }));
  const byKey = useCallback((k: string) => tr.groups.find((g) => g.key === k), [tr.groups]);
  // ↑/↓ moves the selection: keep the chosen row in view
  useEffect(() => {
    if (sel)
      document.querySelector('[data-asset-row="' + sel.replace(/"/g, '') + '"]')?.scrollIntoView({ block: 'nearest' });
  }, [sel]);
  return (
    <TypeSplit<AssetRow>
      typesLabel="Τύποι όπλων"
      types={types}
      typeKey={tr.type}
      onType={tr.setType}
      head={<TypeHead m={m} rows={typeRows} />}
      columns={COLUMNS}
      groups={groups}
      rowKey={(r) => r.key}
      renderRow={(r) => (
        <WeaponLine
          row={r}
          selected={sel === r.key}
          checked={chk.has(r.key)}
          state={state}
          cfg={cfg}
          today={today}
          onSelect={setSel}
          onToggle={toggle}
        />
      )}
      onToggle={(k) => {
        const g = byKey(k);
        if (g) tr.toggle(g);
      }}
      onMore={(k) => {
        const g = byKey(k);
        if (g) tr.more(g);
      }}
      empty={<Empty m={m} />}
      panel={
        cur ? (
          <AssetCard
            key={cur.key}
            row={cur}
            all={m.all}
            cfg={cfg}
            today={today}
            tab={m.ptab}
            setTab={m.setPtab}
            at={m.curIn}
            n={tr.drawn.length}
            inPanel
            onDlg={(t) => m.setDlg({ t, row: cur })}
            onClose={() => m.setSel(null)}
          />
        ) : null
      }
    />
  );
}
