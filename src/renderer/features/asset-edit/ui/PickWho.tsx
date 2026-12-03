// Picker of a soldier or a cadre member, used by the dialogs «Χρέωσε σε…» and «Οδηγός…».
// Purpose: `PickWho` shows the search box for the kind chosen and tells the parent who was picked.
// Does NOT: choose the kind (the dialog's Select does) or save anything.
// Owner layer: renderer/features/asset-edit. Why: ported from main (screens/assets.ts, vehicles.ts, #346–#348).
// Covering test: test/screens-assets.test.ts.
import { useMemo } from 'react';
import { pickPeople } from '../../../../core/duty/indexes';
import { PersonPicker } from '../../../entities/person';
import { useStore } from '../../../shared/model';

/** Who was picked: the holder (`h`) and a text for the dialog. */
export interface Picked {
  h: { k: 'cadre'; cid: string } | { k: 'person'; pid: number };
  label: string;
}
/** Props of `PickWho`. */
export interface PickWhoProps {
  kind: 'soldier' | 'cadre';
  id: string;
  who: Picked | null;
  onPick: (p: Picked) => void;
}

/** The search box and, under it, the person chosen. */
export function PickWho({ kind, id, who, onPick }: PickWhoProps) {
  const { state } = useStore();
  const people = useMemo(
    () => (kind === 'cadre' ? pickPeople(state).filter((p) => p.cid) : state.people.filter((p) => p.active)),
    [kind, state],
  );
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {kind === 'soldier' ? 'Οπλίτης' : 'Στέλεχος'}
      </label>
      <PersonPicker
        key={kind}
        id={id}
        people={people}
        placeholder={kind === 'soldier' ? 'Επώνυμο, όνομα ή ΑΣΜ…' : 'Επώνυμο του στελέχους…'}
        onChange={(pid: number) => {
          const p = people.find((x) => x.id === pid);
          if (p)
            onPick({
              h: p.cid ? { k: 'cadre', cid: p.cid } : { k: 'person', pid: p.id },
              label: (p.rank || '') + ' ' + p.last + ' ' + p.first,
            });
        }}
      />
      {who && (
        <div style={{ marginTop: '6px' }}>
          Διάλεξες: <b>{who.label}</b>
        </div>
      )}
    </div>
  );
}
