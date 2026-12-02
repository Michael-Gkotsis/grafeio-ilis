// The dialog «Νέο είδος στο μητρώο» / «Αλλαγή» of a weapon or material.
// Purpose: `AssetEditDialog` edits the data of one record (category, type, number, place, maintenance, extra fields)
//   and saves it with `saveAsset`; it can also delete the record.
// Does NOT: change the holder or the state (their own dialogs do) or block a doubled number (it only warns).
// Owner layer: renderer/features/asset-edit. Why: ported from main (screens/assets.ts AssetEditDialog, #346).
// Covering test: test/screens-assets.test.ts, test/assets.test.ts.
import { useState } from 'react';
import { holderText, sameNo, type AssetRow } from '../../../../core/assets/assets';
import type { Asset, AssetCfg } from '../../../../core/model/assets';
import { missingOf } from '../../../shared/lib/missingOf';
import { useStore } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';
import { assetOf, formOf, type AssetForm } from '../model/assetEditForm';
import { assetName } from '../model/assetForm';
import { useAssetDo } from '../model/useAssetDo';
import { AssetFields } from './AssetFields';

/** Props of `AssetEditDialog`. */
export interface AssetEditDialogProps {
  row?: AssetRow;
  all: AssetRow[];
  cfg: AssetCfg;
  defCat: string;
  onClose: () => void;
  onSaved: (key: string) => void;
}

/** The dialog. `row` empty = a new record. */
export function AssetEditDialog({ row, all, cfg, defCat, onClose, onSaved }: AssetEditDialogProps) {
  const { state, today } = useStore();
  const doIt = useAssetDo();
  const isNew = !row;
  const a0 = row?.a;
  const first =
    cfg.cats.find((c) => c.id === defCat && c.kind !== 'vehicle')?.id ||
    cfg.cats.find((c) => c.kind !== 'vehicle')?.id ||
    '';
  const [f, setF] = useState<AssetForm>(() => formOf(a0, first));
  const set = <K extends keyof AssetForm>(k: K, v: AssetForm[K]) => setF((x) => ({ ...x, [k]: v }));
  const dups = f.no.trim()
    ? sameNo(all, { key: row?.key || '', a: { ...(a0 || ({} as Asset)), cat: f.cat } }, f.no)
    : [];
  const dupHolders = dups.map((x) => holderText(state, x.a.holder));
  const dupNames = dupHolders.join(', ');
  const dirty = JSON.stringify(f) !== JSON.stringify(formOf(a0, first)) || (isNew && !!f.no);
  const save = async () => {
    const msg = (isNew ? 'Νέο: ' : 'Αλλαγή: ') + [f.type, f.no].filter(Boolean).join(' ');
    const warn = dups.length ? 'ο ίδιος αριθμός υπάρχει και σε ' + dupNames + '.' : undefined;
    const ok = await doIt({ t: 'saveAsset', asset: assetOf(f, row), date: today }, msg, warn, onClose);
    if (ok && row) onSaved(row.key);
  };
  const drop = async () => {
    if (row && (await doIt({ t: 'deleteAsset', id: row.key }, 'Σβήστηκε η εγγραφή ' + a0!.no, undefined, onClose)))
      onSaved('');
  };
  return (
    <Dialog
      title={isNew ? 'Νέο είδος στο μητρώο' : 'Αλλαγή · ' + assetName(a0!)}
      onClose={onClose}
      size="lg"
      dirty={dirty}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          {row?.stored && (
            <Button
              variant="ghost"
              onClick={drop}
              data-tip="Σβήνει την εγγραφή και το ιστορικό της (αναιρείται με Ctrl+Z). Για κύριο όπλο ατόμου ξαναφαίνεται από το Δυναμολόγιο."
            >
              Σβήσε την εγγραφή
            </Button>
          )}
          <Button
            disabled={!f.no.trim() || !f.cat}
            why={missingOf([
              ['Αριθμός', f.no.trim()],
              ['Κατηγορία', f.cat],
            ])}
            onClick={save}
          >
            Αποθήκευση
          </Button>
        </>
      }
    >
      <AssetFields f={f} cfg={cfg} row={row} dupHolders={dupHolders} set={set} />
    </Dialog>
  );
}
