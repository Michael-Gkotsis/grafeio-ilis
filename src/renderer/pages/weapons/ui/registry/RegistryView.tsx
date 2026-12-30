// The tabs «Μητρώο όπλων» and «Υλικό» of «Οπλισμός»: one table for each, with the card of the selected item at the right.
// Purpose: `RegistryView` puts together the head, the tools, the table, the side card (Στοιχεία / Παρελκόμενα / Ιστορικό)
//   and the dialogs of features/asset-edit (one item or the ticked ones).
// Does NOT: write anything (the dialogs run the commands), show vehicles (page `vehicles`) or hold the state
//   (model/useRegistry.tsx). The main weapon of a person is a «virtual» row from the Δυναμολόγιο; the first change makes it
//   a record. Nothing blocks the user.
// Owner layer: renderer/pages/weapons. Why: ported from main (screens/assets.ts RegistryView, #346, #382, Michael 24/11:
//   the material is no longer mixed with the weapons).
// Covering test: test/oplismos-redesign.test.ts, test/screens-assets.test.ts, test/assets.test.ts.
import type { ReactNode } from 'react';
import { AssetEditDialog, AssignDialog, MaintDialog, StateDialog } from '../../../../features/asset-edit';
import { cx } from '../../../../shared/lib/cx';
import { useRegistry, type RegistryModel } from '../../model/useRegistry';
import type { RegistryMode } from '../../model/useRegistryRows';
import { WeaponsOfficeRow } from '../WeaponsOfficeRow';
import { AssetCard } from './AssetCard';
import { WeaponRegister } from './WeaponRegister';
import { RegistryTable } from './RegistryTable';
import { RegistryTools } from './RegistryTools';
import { RegistryTop } from './RegistryTop';

/** The open dialog, if any. */
function Dialogs({ m }: { m: RegistryModel }) {
  const { dlg, setDlg, cfg, all, cat, setSel, mode } = m;
  if (!dlg) return null;
  const close = () => setDlg(null);
  const done = dlg.rows ? m.clearChecks : undefined;
  if (dlg.t === 'edit')
    return (
      <AssetEditDialog
        row={dlg.row}
        all={all}
        cfg={cfg}
        defCat={cat}
        mode={mode}
        onClose={close}
        onSaved={(k) => setSel(k || null)}
      />
    );
  if (!dlg.row && !dlg.rows) return null;
  const rp = { row: dlg.row, rows: dlg.rows, onClose: close, onDone: done };
  if (dlg.t === 'maint') return <MaintDialog {...rp} />;
  if (dlg.t === 'assign' || dlg.t === 'free') return <AssignDialog {...rp} free={dlg.t === 'free'} />;
  return <StateDialog {...rp} mode={dlg.t} />;
}

/** The tab. `tabs` are the tabs of the page, drawn inside the head. */
export function RegistryView({ mode, tabs }: { mode: RegistryMode; tabs: ReactNode }) {
  const m = useRegistry(mode);
  const { cur, cfg, today } = m;
  const weapon = mode === 'weapon';
  return (
    <div className="op" data-mitroo={weapon ? '' : undefined} data-yliko={weapon ? undefined : ''}>
      <RegistryTop m={m} tabs={tabs} />
      {weapon && <WeaponsOfficeRow />}
      <RegistryTools m={m} />
      {weapon ? (
        <WeaponRegister m={m} />
      ) : (
        <div className={cx('op__grid', !cur && 'op__grid--solo')}>
          <div className="op__main">
            <RegistryTable m={m} />
          </div>
          {cur && (
            <AssetCard
              key={cur.key}
              row={cur}
              all={m.all}
              cfg={cfg}
              today={today}
              tab={m.ptab}
              setTab={m.setPtab}
              at={m.curIn}
              n={m.rows.length}
              onDlg={(t) => m.setDlg({ t, row: cur })}
              onClose={() => m.setSel(null)}
            />
          )}
        </div>
      )}
      <Dialogs m={m} />
    </div>
  );
}
