// The list of «Οχήματα» in the look «Ανά τύπο» (PR 2.34, Michael Q13 = A): kinds at the left, vehicles of the kind at the right.
// Purpose: `VehicleRegister` gives the frame `TypeSplit` its kinds (with their numbers), the groups of the shown kind («Προς
//   επισκευή», «Ακινησία», «Συντήρηση σε ≤30 μέρες», the rest), the vehicle lines and the side card of the chosen vehicle.
// Does NOT: hold state (model/useVehicles.tsx, model/useTypeVehicles.ts), count (model/typeVehicles.ts) or run a command.
// Owner layer: renderer/pages/vehicles. Why: the vehicles that need a service come first, in their colour; only the open
//   groups of one kind are drawn.
// Covering test: test/pr234-type-vehicles.test.ts, test/oximata-redesign.test.ts, test/screens-assets.test.ts.
import { useCallback, useEffect, useMemo } from 'react';
import type { AssetRow } from '../../../../core/assets/assets';
import { Button } from '../../../shared/ui';
import { TypeSplit, type SplitGroup, type SplitType } from '../../../widgets/registry-kit';
import type { VehiclesModel } from '../model/useVehicles';
import { groupNote, kindNote, type VehicleGroup } from '../model/typeVehicles';
import { VehicleCard } from './VehicleCard';
import { LINE_HEAD, VehicleLine } from './VehicleLine';

/** The text under an empty list. */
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

/** The title of the shown kind and its numbers. */
function KindHead({ m }: { m: VehiclesModel }) {
  const k = m.tv.kinds.find((x) => x.key === m.tv.kind);
  if (!k) return null;
  return (
    <div className="tsplit__ghead tsplit__thead">
      <b>{k.title}</b>
      <small>{kindNote(k)}</small>
    </div>
  );
}

/** The list. */
export function VehicleRegister({ m }: { m: VehiclesModel }) {
  const { tv, state, today, cfg, sel, cur, setSel } = m;
  const types: SplitType[] = useMemo(
    () => tv.kinds.map((k) => ({ key: k.key, title: k.title, note: kindNote(k), muted: k.total === 0 })),
    [tv.kinds],
  );
  const groups: SplitGroup<AssetRow>[] = tv.groups.map((g: VehicleGroup) => ({
    key: g.key,
    title: g.title,
    note: groupNote(g),
    rows: g.rows,
    open: tv.isOpen(g),
    limit: tv.limitOf(g),
  }));
  const byKey = useCallback((k: string) => tv.groups.find((g) => g.key === k), [tv.groups]);
  // ↑/↓ moves the selection: keep the chosen row in view
  useEffect(() => {
    if (sel)
      document.querySelector('[data-asset-row="' + sel.replace(/"/g, '') + '"]')?.scrollIntoView({ block: 'nearest' });
  }, [sel]);
  if (m.rows.length === 0) return <Empty m={m} />;
  return (
    <TypeSplit<AssetRow>
      typesLabel="Είδη οχημάτων"
      types={types}
      typeKey={tv.kind}
      onType={m.setCat}
      head={<KindHead m={m} />}
      columns={LINE_HEAD}
      groups={groups}
      rowKey={(r) => r.key}
      renderRow={(r) => (
        <VehicleLine
          row={r}
          selected={sel === r.key}
          state={state}
          today={today}
          warnDays={cfg.warnDays}
          onSelect={setSel}
        />
      )}
      onToggle={(k) => {
        const g = byKey(k);
        if (g) tv.toggle(g);
      }}
      onMore={(k) => {
        const g = byKey(k);
        if (g) tv.more(g);
      }}
      empty={<Empty m={m} />}
      panel={
        cur ? (
          <VehicleCard
            key={cur.key}
            row={cur}
            cfg={cfg}
            today={today}
            tab={m.ptab}
            setTab={m.setPtab}
            at={m.curIn}
            n={tv.drawn.length}
            inPanel
            onDlg={(t) => m.setDlg({ t, row: cur })}
            onGone={() => setSel(null)}
            onClose={() => setSel(null)}
          />
        ) : null
      }
    />
  );
}
