// The dialog «Νέο όπλο» / «Νέο υλικό» / «Αλλαγή» of a weapon or material.
// Purpose: `AssetEditDialog` edits the data of one record (category, type, number, place, maintenance, accessories, extra
//   fields) and saves it with `saveAsset` (a new type joins the list of the category; the type, rack and seat of a main
//   weapon follow into the people list); it can also delete the record.
// Does NOT: change the holder or the state (their own dialogs do) or block a doubled number (it only warns).
// Owner layer: renderer/features/asset-edit. Why: ported from main (screens/assets.ts AssetEditDialog, #346, #382).
// Covering test: test/screens-assets.test.ts, test/assets.test.ts, test/oplismos-redesign.test.ts.
import { useState } from 'react';
import { catOf, holderText, sameNo, type AssetRow } from '../../../../core/assets/assets';
import type { Asset, AssetCfg } from '../../../../core/model/assets';
import { missingOf } from '../../../shared/lib/missingOf';
import { useStore } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';
import { assetOf, formOf, startCat, type AssetForm } from '../model/assetEditForm';
import { assetName } from '../model/assetForm';
import { useAssetDo } from '../model/useAssetDo';
import { AssetFields } from './AssetFields';

/** Props of `AssetEditDialog`. */
export interface AssetEditDialogProps {
  row?: AssetRow;
  all: AssetRow[];
  cfg: AssetCfg;
  defCat: string;
  /** What a new item is: a weapon or material (the tab the user is on). */
  mode: 'weapon' | 'material';
  onClose: () => void;
  onSaved: (key: string) => void;
}

/** The dialog. `row` empty = a new record. */
export function AssetEditDialog({ row, all, cfg, defCat, mode, onClose, onSaved }: AssetEditDialogProps) {
  const { state, today } = useStore();
  const doIt = useAssetDo();
  const isNew = !row;
  const a0 = row?.a;
  // new: the kind of the tab the user is on; a change: the kind of the category of the item
  const kind: string = a0 ? catOf(cfg, a0.cat)?.kind || 'weapon' : mode;
  const first = startCat(cfg, defCat, kind);
  const [f, setF] = useState<AssetForm>(() => formOf(a0, first));
  const [newT, setNewT] = useState(false);
  const [accTouched, setAccTouched] = useState(false);
  const weapon = (catOf(cfg, f.cat)?.kind || kind) === 'weapon';
  const set = <K extends keyof AssetForm>(k: K, v: AssetForm[K]) => setF((x) => ({ ...x, [k]: v }));
  const dups = f.no.trim()
    ? sameNo(all, { key: row?.key || '', a: { ...(a0 || ({} as Asset)), cat: f.cat } }, f.no)
    : [];
  const dupHolders = dups.map((x) => holderText(state, x.a.holder));
  const dirty = JSON.stringify(f) !== JSON.stringify(formOf(a0, first)) || (isNew && !!f.no) || newT;
  const canSave = !!f.cat && (weapon ? !!f.no.trim() : !!f.no.trim() || !!f.type.trim());
  const save = async () => {
    const msg = (isNew ? 'Νέο: ' : 'Αλλαγή: ') + [f.type, f.no].filter(Boolean).join(' ');
    const warn = dups.length ? 'ο ίδιος αριθμός υπάρχει και σε ' + dupHolders.join(', ') + '.' : undefined;
    const asset = assetOf(f, row, accTouched);
    const ok = await doIt({ t: 'saveAsset', asset, date: today, addType: newT && !!f.type.trim(), syncPrimary: true }, msg, warn, onClose);
    if (ok && row) onSaved(row.key);
  };
  const drop = async () => {
    if (row && (await doIt({ t: 'deleteAsset', id: row.key }, 'Σβήστηκε η εγγραφή ' + a0!.no, undefined, onClose)))
      onSaved('');
  };
  return (
    <Dialog
      title={isNew ? (weapon ? 'Νέο όπλο' : 'Νέο υλικό') : 'Αλλαγή · ' + assetName(a0!)}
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
            disabled={!canSave}
            why={missingOf([
              [weapon ? 'Αριθμός όπλου' : 'Σειριακός ή είδος', weapon ? f.no.trim() : f.no.trim() || f.type.trim()],
              ['Κατηγορία', f.cat],
            ])}
            onClick={save}
          >
            Αποθήκευση
          </Button>
        </>
      }
    >
      <AssetFields
        f={f}
        cfg={cfg}
        row={row}
        kind={kind}
        dupHolders={dupHolders}
        newT={newT}
        setNewT={setNewT}
        set={set}
        touchAccs={() => setAccTouched(true)}
      />
    </Dialog>
  );
}
