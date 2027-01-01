// The window «Όχι μαζί» (improvement 14).
// Purpose: `ApartDialog` adds a pair (two soldiers, same service or same day, optional «Έως» and text) and removes one;
//   each press is one command = one undo.
// Does NOT: apply a pair (core/duty/wishes.ts). A read-only office only reads the list.
// Owner layer: renderer/features/duty-wishes.
// Covering test: test/wishes-windows.test.ts.
import { useState } from 'react';
import { useReadOnly, useStore } from '../../../shared/model';
import { Button, DateField, Dialog, Segmented, Why } from '../../../shared/ui';
import { apartMiss, apartRows, ownSoldiers } from '../model/view';
import { SoldierField } from './SoldierField';
import { WishList } from './WishList';

const HOWS = [
  { value: 'svc', label: 'Στην ίδια υπηρεσία' },
  { value: 'day', label: 'Την ίδια μέρα' },
];

// The fields of a new pair.
function NewPair() {
  const { state, today, run } = useStore();
  const [a, setA] = useState<number | null>(null);
  const [b, setB] = useState<number | null>(null);
  const [how, setHow] = useState<'svc' | 'day'>('svc');
  const [to, setTo] = useState('');
  const [text, setText] = useState('');
  const miss = apartMiss(a, b);
  const people = ownSoldiers(state);
  const add = async () => {
    if (a === null || b === null) return;
    if (!(await run({ t: 'saveApart', apart: { a, b, how, text, ...(to ? { to } : {}) } }))) return;
    setA(null);
    setB(null);
    setText('');
  };
  return (
    <div className="dwish__new">
      <SoldierField id="da-a" label="Πρώτος" people={people} value={a} onChange={setA} />
      <SoldierField id="da-b" label="Δεύτερος" people={people} value={b} onChange={setB} />
      <Segmented value={how} onChange={(v: string) => setHow(v as 'svc' | 'day')} items={HOWS} />
      <div className="field">
        <label className="field__label" htmlFor="da-to">
          Έως (προαιρετικό)
        </label>
        <DateField
          id="da-to"
          className="ui-input"
          clearable
          min={today}
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>
      <div className="field dwish__text">
        <label className="field__label" htmlFor="da-text">
          Αιτιολογία (προαιρετικό)
        </label>
        <input id="da-text" className="ui-input" value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <Button disabled={!!miss} why={miss} onClick={add}>
        + Πρόσθεσε
      </Button>
      <Why text={a === null || b === null ? '' : miss} />
    </div>
  );
}

export function ApartDialog({ onClose }: { onClose: () => void }) {
  const { state, today, run } = useStore();
  const readOnly = useReadOnly();
  return (
    <Dialog
      title="Όχι μαζί"
      size="lg"
      onClose={onClose}
      dirty={false}
      footer={
        // the focus stays here: a focus in the name field opens its list over what is saved
        <Button data-autofocus="" variant="outline" onClick={onClose}>
          Κλείσε
        </Button>
      }
    >
      {!readOnly && <NewPair />}
      <WishList
        lists={apartRows(state, today)}
        onDrop={readOnly ? undefined : (id) => void run({ t: 'dropApart', id })}
      />
    </Dialog>
  );
}
