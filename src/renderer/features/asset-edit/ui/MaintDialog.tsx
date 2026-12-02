// The dialogs «Έγινε συντήρηση» and «Προς επισκευή / Προς διαγραφή / Διαγράφηκε οριστικά» of a weapon or material.
// Purpose: `MaintDialog` writes the date of a maintenance (and shows the next one); `StateDialog` changes the state of
//   the item or removes it for good.
// Does NOT: the same for vehicles (VehicleDialogs.tsx: km and engine hours) or change the state itself (commands do).
// Owner layer: renderer/features/asset-edit. Why: ported from main (screens/assets.ts, #346).
// Covering test: test/screens-assets.test.ts.
import { useState } from 'react';
import { addMonths, type AssetRow } from '../../../../core/assets/assets';
import { dmy } from '../../../../core/lib/dates';
import type { Command } from '../../../../core/commands/types';
import { useStore } from '../../../shared/model';
import { Button, DateField, Dialog } from '../../../shared/ui';
import { assetName, onDateRequired } from '../model/assetForm';
import { assetRef, useAssetDo } from '../model/useAssetDo';

/**
 * Props of the dialogs of one row, or of many (`rows`, the ticked rows of the register: one command, one undo).
 * `onDone` runs after a successful save (the page clears its ticks).
 */
export interface RowDialogProps {
  row?: AssetRow;
  rows?: AssetRow[];
  onClose: () => void;
  onDone?: () => void;
}

/** Props of the dialogs of exactly one row (the vehicle dialogs). */
export interface OneRowProps {
  row: AssetRow;
  onClose: () => void;
}

/** The rows the dialog works on: the ticked rows, else the one row. */
export const listOf = (row?: AssetRow, rows?: AssetRow[]): AssetRow[] => (rows?.length ? rows : row ? [row] : []);
/** Their name for titles and messages: the item, or «N είδη». */
export const plural = (l: AssetRow[]): string => (l.length === 1 ? assetName(l[0].a) : l.length + ' είδη');

/** The maintenance is done on a date; the next one = date + «κάθε N μήνες». */
export function MaintDialog({ row, rows, onClose, onDone }: RowDialogProps) {
  const { today } = useStore();
  const doIt = useAssetDo();
  const list = listOf(row, rows);
  const a = list[0].a;
  const [date, setDate] = useState<string>(today);
  const [note, setNote] = useState('');
  const every = a.maint?.every ?? list[0].cat?.every;
  const next = every && date ? addMonths(date, every) : '';
  const nm = plural(list);
  const cmd: Command =
    list.length > 1
      ? { t: 'assetBulk', items: list.map(assetRef), op: { k: 'maint', note }, date }
      : { t: 'assetMaint', ...assetRef(list[0]), date, note };
  const save = async () => {
    if (await doIt(cmd, 'Συντήρηση ' + nm + ' ' + dmy(date), undefined, onClose)) onDone?.();
  };
  return (
    <Dialog
      title={'Έγινε συντήρηση · ' + nm}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!date} why="Λείπει: Ημερομηνία συντήρησης" onClick={save}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      <div className="stack">
        <div className="field">
          <label className="field__label" htmlFor="am-d">
            Ημερομηνία συντήρησης
          </label>
          <DateField id="am-d" value={date} onChange={onDateRequired(setDate)} />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="am-n">
            Σημείωση (προαιρετικά)
          </label>
          <input
            id="am-n"
            className="ui-input"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="π.χ. ΕΜΑ Ταξιαρχίας"
          />
        </div>
        <p className="note" style={{ margin: 0 }}>
          {list.length > 1
            ? 'Η συντήρηση γράφεται σε όλα τα επιλεγμένα· η επόμενη ορίζεται από το «κάθε Ν μήνες» του καθενός.'
            : next
              ? 'Επόμενη συντήρηση: ' + dmy(next) + ' (κάθε ' + every + ' μήνες).'
              : 'Δεν έχει οριστεί «κάθε Ν μήνες» (στην «Αλλαγή…» ή στην κατηγορία): θα γραφτεί μόνο η τελευταία συντήρηση.'}
        </p>
      </div>
    </Dialog>
  );
}

/** What the state dialog does: to repair, to write off, or remove for good. */
export type StateMode = 'repair' | 'writeoff' | 'gone';

const TITLES: Record<StateMode, [string, string]> = {
  repair: ['Προς επισκευή · ', 'Επέστρεψε από επισκευή · '],
  writeoff: ['Προς διαγραφή · ', 'Όχι πια προς διαγραφή · '],
  gone: ['Διαγράφηκε οριστικά · ', 'Διαγράφηκε οριστικά · '],
};

/** The item goes to repair or to write-off (or comes back), or is removed for good (`gone`). */
export function StateDialog({ row, rows, mode, onClose, onDone }: RowDialogProps & { mode: StateMode }) {
  const { today } = useStore();
  const doIt = useAssetDo();
  const list = listOf(row, rows);
  const bulk = list.length > 1;
  const a = list[0].a;
  const nm = plural(list);
  const back =
    !bulk &&
    ((mode === 'repair' && (a.state === 'repair' || a.state === 'immobile')) ||
      (mode === 'writeoff' && a.state === 'writeoff'));
  const [why, setWhy] = useState('');
  const [date, setDate] = useState<string>(today);
  const run = async () => {
    if (mode === 'gone')
      return doIt(
        { t: 'assetGone', ...assetRef(list[0]), why, date },
        'Διαγράφηκε από το μητρώο: ' + nm,
        undefined,
        onClose,
      );
    const state = back ? 'ok' : mode === 'repair' ? 'repair' : 'writeoff';
    const text = back ? 'λειτουργικό' : mode === 'repair' ? 'προς επισκευή' : 'προς διαγραφή';
    const cmd: Command = bulk
      ? { t: 'assetBulk', items: list.map(assetRef), op: { k: 'state', state, why }, date }
      : { t: 'assetState', ...assetRef(list[0]), state, why, date };
    return doIt(cmd, nm + ': ' + text, undefined, onClose);
  };
  const go = async () => {
    if (await run()) onDone?.();
  };
  return (
    <Dialog
      title={TITLES[mode][back ? 1 : 0] + nm}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={go}>Αποθήκευση</Button>
        </>
      }
    >
      <div className="stack">
        <div className="field">
          <label className="field__label" htmlFor="as-d">
            Ημερομηνία
          </label>
          <DateField id="as-d" value={date} onChange={onDateRequired(setDate)} />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="as-w">
            {back ? 'Σημείωση (προαιρετικά)' : 'Λόγος (προαιρετικά)'}
          </label>
          <input
            id="as-w"
            className="ui-input"
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            placeholder={mode === 'repair' ? 'π.χ. σκανδάλη' : 'π.χ. φθορά, καταστροφή'}
            data-autofocus=""
          />
        </div>
        {mode === 'gone' && (
          <p className="note" style={{ margin: 0 }}>
            Το είδος φεύγει από τον πίνακα και από το Excel. Το ιστορικό του μένει και αναιρείται με Ctrl+Z.
          </p>
        )}
      </div>
    </Dialog>
  );
}
