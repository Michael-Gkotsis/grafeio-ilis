// The card of the chosen vehicle, at the right of the list.
// Purpose: `VehicleCard` shows plate and type, the state line, the data, «Τελευταία» and the buttons with the menu
//   «Περισσότερα ▾» (immobile, repair, driver, charge, delete).
// Does NOT: know which dialog is open (the screen does) or change the vehicle in any other way.
// Owner layer: renderer/pages/vehicles. Why: ported from main (screens/vehicles.ts VehicleCard, #348), new look.
// Covering test: test/oximata-redesign.test.ts, test/screens-assets.test.ts, test/vehicles.test.ts.
import { useMemo } from 'react';
import { assetHistory, type AssetRow } from '../../../../core/assets/assets';
import { vehName } from '../../../../core/assets/vehicles';
import type { AssetCfg } from '../../../../core/model/assets';
import { assetRef, useAssetDo } from '../../../features/asset-edit';
import { useStore } from '../../../shared/model';
import { Button, Icon } from '../../../shared/ui';
import { MenuBtn, type MenuItem } from '../../../widgets/registry-kit';
import type { VehicleDialog } from '../model/useVehicles';
import { Facts, Latest, StateLine } from './VehicleFacts';

/** Props of `VehicleCard`. */
export interface VehicleCardProps {
  row: AssetRow;
  cfg: AssetCfg;
  today: string;
  onDlg: (t: VehicleDialog['t']) => void;
  onGone: () => void;
  onClose: () => void;
}

/** The buttons: the four main ones and the menu «Περισσότερα ▾». */
function Actions({ row, today, onDlg, onGone }: Pick<VehicleCardProps, 'row' | 'today' | 'onDlg' | 'onGone'>) {
  const doIt = useAssetDo();
  const a = row.a;
  const down = a.state === 'repair' || a.state === 'immobile';
  const more: MenuItem[] = [
    ...(down
      ? [
          {
            label: 'Επανήλθε',
            fn: () => {
              doIt({ t: 'assetState', ...assetRef(row), state: 'ok', date: today }, vehName(a) + ': επανήλθε');
            },
          },
        ]
      : [
          { label: 'Ακινησία…', fn: () => onDlg('immobile') },
          { label: 'Προς επισκευή…', fn: () => onDlg('repair') },
        ]),
    { label: 'Οδηγός…', fn: () => onDlg('driver') },
    { label: 'Χρέωσε σε…', fn: () => onDlg('assign') },
    { sep: true },
    {
      label: 'Σβήσε το όχημα',
      fn: async () => {
        if (await doIt({ t: 'deleteAsset', id: row.key }, 'Σβήστηκε το όχημα ' + vehName(a))) onGone();
      },
      tip: 'Σβήνει το όχημα και το ιστορικό του (αναιρείται με Ctrl+Z)',
    },
  ];
  return (
    <div className="vcard__acts">
      <Button size="sm" variant="outline" onClick={() => onDlg('fuel')}>
        + Γέμισμα…
      </Button>
      <Button size="sm" variant="outline" onClick={() => onDlg('km')}>
        {'+ ' + (row.cat?.hours ? 'Ώρες' : 'Χιλιόμετρα') + '…'}
      </Button>
      <Button size="sm" variant="outline" onClick={() => onDlg('maint')}>
        Έγινε συντήρηση…
      </Button>
      <Button size="sm" variant="outline" onClick={() => onDlg('edit')}>
        Άλλαξε
      </Button>
      <MenuBtn size="sm" label="Περισσότερα" items={more} />
    </div>
  );
}

/** The card. */
export function VehicleCard({ row, cfg, today, onDlg, onGone, onClose }: VehicleCardProps) {
  const { state } = useStore();
  const a = row.a;
  const hist = useMemo(() => assetHistory(state.assetLog, row.key), [state.assetLog, row.key]);
  const sub = [a.type, row.cat?.name || 'Χωρίς κατηγορία'].filter(Boolean).join(', ');
  return (
    <aside className="ui-card vcard" aria-label={'Καρτέλα οχήματος ' + (vehName(a) || '')} data-asset-card="">
      <div className="vcard__head">
        <div>
          <h3>{a.plate || a.no || '—'}</h3>
          <div className="vcard__sub" data-tip={sub}>
            {sub}
          </div>
        </div>
        <button type="button" className="op__x" aria-label="Κλείσιμο καρτέλας" data-tip="Κλείσιμο" onClick={onClose}>
          {Icon.x}
        </button>
      </div>
      <div className="vcard__body">
        <StateLine row={row} today={today} warnDays={cfg.warnDays} hist={hist} onDlg={onDlg} />
        <Facts row={row} today={today} warnDays={cfg.warnDays} />
        <Latest row={row} hist={hist} />
      </div>
      <Actions row={row} today={today} onDlg={onDlg} onGone={onGone} />
    </aside>
  );
}
