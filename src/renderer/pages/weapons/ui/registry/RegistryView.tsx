// The tabs «Μητρώο όπλων» and «Υλικό» of «Οπλισμός»: the strip of types or categories, the list, and the card of the
// chosen item at the right.
// Purpose: `RegistryView` puts together the head («+ Νέο όπλο» / «+ Νέο υλικό»), the two lines of tools, the list, the
//   side card, the bar of the ticked rows and the dialogs.
// Does NOT: write anything (the dialogs run the commands), show vehicles (page `vehicles`) or hold the state
//   (model/useRegistry.tsx). The main weapon of a person is a «virtual» row from the Δυναμολόγιο; the first change makes it
//   a record. Nothing blocks the user.
// Owner layer: renderer/pages/weapons. Why: new look, steps 3 and 4 (the tables of main #346, #382 and PR 2.33 in one frame).
// Covering test: test/oplismos-redesign.test.ts, test/screens-assets.test.ts, test/pr233-register-view.test.ts.
import { useState, type ReactNode } from 'react';
import { AssetEditDialog, AssignDialog, MaintDialog, StateDialog } from '../../../../features/asset-edit';
import { WeaponInDialog } from '../../../../features/weapon-move';
import { cx } from '../../../../shared/lib/cx';
import { Button } from '../../../../shared/ui';
import { useRegistry, type RegistryModel } from '../../model/useRegistry';
import type { RegistryMode } from '../../model/useRegistryRows';
import { useTableHeight } from '../../model/useTableHeight';
import { WeaponsHead } from '../WeaponsHead';
import { WeaponsOfficeRow } from '../WeaponsOfficeRow';
import { AssetCard } from './AssetCard';
import { FindLine, KindLine, RegistryDock } from './RegistryBars';
import { RegistryList } from './RegistryList';

/** The height of the bar of the ticked rows, and the air under the list with no bar. */
const BAR = 52,
  NO_BAR = 6;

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
  const box = useTableHeight(m.chk.size ? BAR : NO_BAR);
  const [inFor, setInFor] = useState<string | null>(null);
  const add = <Button onClick={() => m.setDlg({ t: 'edit' })}>{weapon ? '+ Νέο όπλο' : '+ Νέο υλικό'}</Button>;
  return (
    <div className="wscreen" data-mitroo={weapon ? '' : undefined} data-yliko={weapon ? undefined : ''}>
      <WeaponsHead tabs={tabs} action={add} />
      {weapon && <WeaponsOfficeRow />}
      <KindLine m={m} />
      <FindLine m={m} />
      <div className={cx('reg', cur && 'reg--card')}>
        <RegistryList m={m} box={box} />
        {cur && (
          <div className="reg__side" style={{ height: box.height + 2 }}>
            <AssetCard
              key={cur.key}
              row={cur}
              all={m.all}
              cfg={cfg}
              today={today}
              now={m.now(cur)}
              onDlg={(t) => m.setDlg({ t, row: cur })}
              onIn={setInFor}
              onClose={() => m.setSel(null)}
            />
          </div>
        )}
      </div>
      <RegistryDock m={m} />
      <Dialogs m={m} />
      {inFor && <WeaponInDialog ids={[inFor]} onClose={() => setInFor(null)} />}
    </div>
  );
}
