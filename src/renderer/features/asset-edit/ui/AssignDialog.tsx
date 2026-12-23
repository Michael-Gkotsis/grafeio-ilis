// The dialog «Χρέωσε σε…»: charge an item to a soldier, a cadre member, another unit, a private person, or nobody.
// Purpose: `AssignDialog` picks the holder, explains what happens to the main weapon, and runs `assetHolder`.
// Does NOT: change the people list itself (the command `assetHolder` does, through `setWeapons`).
// Owner layer: renderer/features/asset-edit. Why: ported from main (screens/assets.ts AssignDialog, #346). Used by the
//   «Μητρώο» of the weapons and by the vehicles.
// Covering test: test/screens-assets.test.ts, test/assets.test.ts.
import { useState } from 'react';
import { sameHolder, type AssetRow } from '../../../../core/assets/assets';
import type { Command } from '../../../../core/commands/types';
import type { AssetHolder } from '../../../../core/model/assets';
import { weaponKey } from '../../../../core/weapons/weaponKeys';
import { useStore } from '../../../shared/model';
import { Button, DateField, Dialog, Segmented } from '../../../shared/ui';
import { HOLDER_KINDS, holderSaid, onDateRequired, openKinds } from '../model/assetForm';
import { assetRef, useAssetDo } from '../model/useAssetDo';
import { listOf, plural, type RowDialogProps } from './MaintDialog';
import { PickWho, type Picked } from './PickWho';
import { sideShown } from '../../../shared/lib/functions';

type HolderState = Parameters<typeof holderSaid>[0];

/** Does this holder already have a main weapon in the people list? */
function hasMainWeapon(
  state: HolderState & { people: { id: number; weapon?: string }[]; cadreList: { id: string; weapon?: string }[] },
  h: AssetHolder,
): boolean {
  if (h.k === 'person') return !!weaponKey(state.people.find((p) => p.id === h.pid)?.weapon);
  if (h.k === 'cadre') return !!weaponKey(state.cadreList.find((c) => c.id === h.cid)?.weapon);
  return false;
}

/** The sentence that says what will happen with the weapon number. */
function holderNote(
  state: Parameters<typeof hasMainWeapon>[0],
  row: AssetRow,
  holder: AssetHolder | null | undefined,
  who: Picked | null,
  primary: boolean,
  bulk: boolean,
): string {
  if (holder === undefined) return '';
  if (bulk)
    return holder && row.cat?.kind === 'weapon'
      ? 'Όσα όπλα δεν είναι ήδη κύρια όπλα άλλου θα γραφτούν ως δεύτερα όπλα του· αν δεν έχει όπλο, το πρώτο γίνεται και κύριο όπλο στο Δυναμολόγιο. Μία αναίρεση τα γυρίζει όλα.'
      : 'Μία αναίρεση τα γυρίζει όλα.';
  if (row.link && holder && sameHolder(holder, row.link)) return 'Ήδη χρεωμένο σε αυτόν από το Δυναμολόγιο.';
  if (row.link)
    return (
      'Το όπλο είναι το κύριο όπλο του ' +
      holderSaid(state, row.link) +
      ': θα σβηστεί από εκεί (καρτέλα › Όπλα) και θα πάει στον νέο κάτοχο.'
    );
  if (who && row.cat?.kind === 'weapon')
    return primary
      ? 'Έχει ήδη κύριο όπλο: αυτό θα μπει ως δεύτερο όπλο, στο μητρώο.'
      : 'Δεν έχει όπλο: θα γραφτεί και ως κύριο όπλο του ' +
          // a cadre weapon is corrected in the cadre card, not in «Όπλα ανά άτομο» (soldiers only; full test 4/12)
          (holder?.k === 'cadre'
            ? 'στα στοιχεία του στελέχους (Στελέχη › «Άλλαξε»).'
            : 'στο Δυναμολόγιο (Οπλισμός › Όπλα ανά άτομο).');
  return '';
}

/** The holder the form describes: `null` = nobody, `undefined` = not complete yet (nothing picked or no name). */
function holderOf(kind: string, name: string, who: Picked | null): AssetHolder | null | undefined {
  if (kind === 'none') return null;
  if (kind === 'unit' || kind === 'ext') return name.trim() ? { k: kind, name: name.trim() } : undefined;
  return who?.h;
}

/** The fields of the dialog. */
interface AssignFieldsProps {
  kind: string;
  setKind: (k: string) => void;
  who: Picked | null;
  setWho: (w: Picked | null) => void;
  name: string;
  setName: (n: string) => void;
  date: string;
  setDate: (d: string) => void;
  note: string;
}

function AssignFields(p: AssignFieldsProps) {
  const { settings } = useStore().state;
  const { kind, who, name, date, note } = p;
  return (
    <div className="stack">
      <div className="field">
        <label className="field__label" htmlFor="ag-k">
          Σε ποιον
        </label>
        <Segmented
          small={true}
          label="Σε ποιον"
          value={kind}
          onChange={(k: string) => {
            p.setKind(k);
            p.setWho(null);
          }}
          items={openKinds(HOLDER_KINDS, settings, kind).map(([value, label]) => ({ value, label }))}
        />
      </div>
      {(kind === 'soldier' || kind === 'cadre') && <PickWho kind={kind} id="ag-p" who={who} onPick={p.setWho} />}
      {(kind === 'unit' || kind === 'ext') && (
        <div className="field">
          <label className="field__label" htmlFor="ag-n">
            {kind === 'unit' ? 'Όνομα μονάδας' : 'Όνομα'}
          </label>
          <input
            id="ag-n"
            className="ui-input"
            value={name}
            onChange={(e) => p.setName(e.target.value)}
            placeholder={kind === 'unit' ? 'π.χ. 50 ΕΜΑ' : ''}
            data-autofocus=""
          />
        </div>
      )}
      <div className="field">
        <label className="field__label" htmlFor="ag-d">
          Ημερομηνία
        </label>
        <DateField id="ag-d" value={date} onChange={onDateRequired(p.setDate)} />
      </div>
      {note && (
        <p className="note" style={{ margin: 0 }}>
          {note}
        </p>
      )}
    </div>
  );
}

/** The dialog. */
/** `free`: the dialog opens on «Κανείς (αχρέωτο)», for the button «Ξεχρέωσε» (the same command and checks). */
export function AssignDialog({ row: one, rows, onClose, onDone, free }: RowDialogProps & { free?: boolean }) {
  const { state, today } = useStore();
  const doIt = useAssetDo();
  const list = listOf(one, rows);
  const bulk = list.length > 1;
  const row = list[0];
  const nm = plural(list);
  const [kind, setKind] = useState(() => (free ? 'none' : sideShown(state.settings, 'p') ? 'soldier' : 'cadre'));
  const [who, setWho] = useState<Picked | null>(null);
  const [name, setName] = useState('');
  const [date, setDate] = useState<string>(today);
  const holder = holderOf(kind, name, who);
  const same = !!row.link && !!holder && sameHolder(holder, row.link);
  const weapons = list.every((r) => r.cat?.kind === 'weapon');
  const primary = !!who && weapons && !bulk && !same ? hasMainWeapon(state, who.h) : false;
  const hasOther =
    !bulk && !!holder && !!row.link && (holder.k === 'person' || holder.k === 'cadre') && hasMainWeapon(state, holder);
  const msg = holder ? 'χρεώθηκε σε ' + holderSaid(state, holder) : 'αχρέωτο';
  const save = async () => {
    const cmd: Command = bulk
      ? { t: 'assetBulk', items: list.map(assetRef), op: { k: 'holder', holder: holder ?? null }, date }
      : { t: 'assetHolder', ...assetRef(row), holder: holder ?? null, date };
    if (await doIt(cmd, nm + ': ' + msg, hasOther ? 'έχει ήδη άλλο κύριο όπλο' : undefined, onClose)) onDone?.();
  };
  const note = holderNote(state, row, holder, who, primary, bulk);
  return (
    <Dialog
      title={'Χρέωσε σε… · ' + nm}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={holder === undefined} why="Λείπει: Σε ποιον (διάλεξε ή γράψε όνομα)" onClick={save}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      <AssignFields {...{ kind, setKind, who, setWho, name, setName, date, setDate, note }} />
    </Dialog>
  );
}
