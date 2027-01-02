// The window «Επιθυμίες για υπηρεσία» (improvement 13).
// Purpose: `WishDialog` adds a wish (soldier, days, «Όχι» or «Θέλει», optional text) and removes one; each press is one
//   command = one undo.
// Does NOT: apply a wish (core/duty/wishes.ts). A read-only office only reads the list.
// Owner layer: renderer/features/duty-wishes.
// Covering test: test/wishes-windows.test.ts.
import { useState } from 'react';
import { useReadOnly, useStore } from '../../../shared/model';
import { Button, DateField, Dialog, Segmented, Why } from '../../../shared/ui';
import { ownSoldiers, wishMiss, wishRows } from '../model/view';
import { SoldierField } from './SoldierField';
import { WishList } from './WishList';

const WANTS = [
  { value: 'no', label: 'Όχι υπηρεσία' },
  { value: 'yes', label: 'Θέλει υπηρεσία' },
];

// The fields of a new wish; after a save the soldier and the text are emptied, the days stay for the next man.
function NewWish() {
  const { state, today, run } = useStore();
  const [pid, setPid] = useState<number | null>(null);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [want, setWant] = useState<'no' | 'yes'>('no');
  const [text, setText] = useState('');
  const miss = wishMiss(pid, from, to);
  const add = async () => {
    if (pid === null || !(await run({ t: 'saveWish', wish: { pid, from, to, want, text } }))) return;
    setPid(null);
    setText('');
  };
  return (
    <div className="dwish__new">
      <SoldierField id="dw-pid" label="Στρατιώτης" people={ownSoldiers(state)} value={pid} onChange={setPid} />
      <div className="field">
        <label className="field__label" htmlFor="dw-from">
          Από
        </label>
        <DateField
          id="dw-from"
          className="ui-input"
          value={from}
          onChange={(e) => {
            setFrom(e.target.value);
            if (to < e.target.value) setTo(e.target.value);
          }}
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="dw-to">
          Έως
        </label>
        <DateField id="dw-to" className="ui-input" min={from} value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      <Segmented value={want} onChange={(v: string) => setWant(v as 'no' | 'yes')} items={WANTS} />
      <div className="field dwish__text">
        <label className="field__label" htmlFor="dw-text">
          Αιτιολογία (προαιρετικό)
        </label>
        <input id="dw-text" className="ui-input" value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <Button disabled={!!miss} why={miss} onClick={add}>
        + Πρόσθεσε
      </Button>
      <Why text={pid === null ? '' : miss} />
    </div>
  );
}

export function WishDialog({ onClose }: { onClose: () => void }) {
  const { state, today, run } = useStore();
  const readOnly = useReadOnly();
  return (
    <Dialog
      title="Επιθυμίες για υπηρεσία"
      size="lg"
      onClose={onClose}
      dirty={false}
      footer={
        <>
          <span className="dwish__note">Οι κανόνες και η σειρά μετρούν πρώτα.</span>
          {/* the focus stays here: a focus in the name field opens its list over what is saved */}
          <Button data-autofocus="" variant="outline" onClick={onClose}>
            Κλείσε
          </Button>
        </>
      }
    >
      {!readOnly && <NewWish />}
      <WishList
        lists={wishRows(state, today)}
        onDrop={readOnly ? undefined : (id) => void run({ t: 'dropWish', id })}
      />
    </Dialog>
  );
}
