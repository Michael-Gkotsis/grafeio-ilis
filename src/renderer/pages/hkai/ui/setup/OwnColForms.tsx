// The two small forms of the panel of «Στήσιμο › Καταστάσεις»: the name of an own column, and a new own column.
// Purpose: `OwnNameForm` (name and short name of `u1…`) and `NewColForm` (name and group), both through `useStatesEdit`, that
//   is the command of the card «Δικές μου στήλες» (`setHkCols`).
// Does NOT: edit a column of the form (those names are fixed) or check the name (core/people/hkCols.ts does, and says why).
// Owner layer: renderer/pages/hkai. Why: PC.6a (Michael 15/12): only own columns have a name to change.
// Covering test: test/pc6a-setup-page.test.ts.
import { useState } from 'react';
import { HK_COL_NAME_MAX, HK_COL_SHORT_MAX } from '../../../../../shared/hkCols';
import { Button, Segmented } from '../../../../shared/ui';
import type { StatesEdit } from '../../model/useStatesEdit';

/** Name and short name of an own column. */
export function OwnNameForm({
  colKey,
  name,
  short,
  edit,
}: {
  colKey: string;
  name: string;
  short: string;
  edit: StatesEdit;
}) {
  const [n, setN] = useState(name);
  const [s, setS] = useState(short);
  const dirty = n !== name || s !== short;
  return (
    <div className="hkstates__form">
      <label className="field">
        <span className="field__label">Όνομα στο χαρτί</span>
        <input className="ui-input" maxLength={HK_COL_NAME_MAX} value={n} onChange={(e) => setN(e.target.value)} />
      </label>
      <label className="field">
        <span className="field__label">Συντομία</span>
        <input className="ui-input" maxLength={HK_COL_SHORT_MAX} value={s} onChange={(e) => setS(e.target.value)} />
      </label>
      <Button size="sm" disabled={!dirty || !n.trim()} why="Δεν άλλαξε κάτι" onClick={() => edit.rename(colKey, n, s)}>
        Αποθήκευση
      </Button>
    </div>
  );
}

/** A new own column. */
export function NewColForm({ edit, onDone }: { edit: StatesEdit; onDone: () => void }) {
  const [n, setN] = useState('');
  const [grp, setGrp] = useState<'kol' | 'abs'>('kol');
  const add = async () => {
    if (await edit.add(n, grp)) onDone();
  };
  return (
    <div className="hkstates__form">
      <h3 className="hkstates__title">Νέα κατάσταση</h3>
      <p className="note">Μπαίνει στο τέλος της ομάδας της, πριν από το σύνολο.</p>
      <label className="field">
        <span className="field__label">Όνομα στο χαρτί</span>
        <input
          className="ui-input"
          maxLength={HK_COL_NAME_MAX}
          placeholder="π.χ. Καραντίνα"
          value={n}
          onChange={(e) => setN(e.target.value)}
        />
      </label>
      <Segmented
        value={grp}
        onChange={setGrp}
        items={[
          { value: 'kol', label: 'Κωλυόμενοι' },
          { value: 'abs', label: 'Απόντες' },
        ]}
      />
      <Button
        size="sm"
        disabled={!n.trim() || edit.full}
        why={edit.full ? 'Έχεις ήδη τις δικές σου στήλες που χωράνε' : 'Γράψε όνομα'}
        onClick={add}
      >
        Πρόσθεσε
      </Button>
    </div>
  );
}
