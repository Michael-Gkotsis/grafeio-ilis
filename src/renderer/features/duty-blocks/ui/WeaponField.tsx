// The field «Όπλο της υπηρεσίας» of the service form: «Ένοπλη», «Άοπλη» or «Αυστηρά άοπλη», and the weapon of an armed one.
//
// Purpose: `WeaponField` replaces the old «Ένοπλη» checkbox with a three-way switch (main #527) and keeps the «Όπλο»
//   choice (δικό του / της θέσης) under an armed duty.
// Does NOT: save anything (the dialogs run the command) or decide who enters (core/duty/strictUnarmed.ts `strictOnly`).
// Owner layer: renderer/features/duty-blocks. Why: port of main #527 in the rewrite design; a file of its own, because
//   BlockForm.tsx is near its size limit.
// Covering test: test/strict-unarmed-service.test.ts, test/screens-dialogs-forms.test.ts.
import { GoLink, Segmented, Select, type ValueEvent } from '../../../shared/ui';
import type { BlockFormState } from '../model/useBlockForm';

type Weapon = 'armed' | 'unarmed' | 'only';

const WEAPON_TIP =
  'Δικό του: κάθε άτομο βγάζει το δικό του όπλο στο νούμερό του. Της θέσης: βγαίνει το όπλο του 1ου νούμερου και ' +
  'περνά από χέρι σε χέρι στις αλλαγές· τα όπλα των άλλων μένουν ΕΝΤΟΣ.';

// A function (a fresh element per render) that comes before the first help text on purpose: test/ux-names.test.ts
// reads the source text and wants a GoLink, never plain «Ρυθμίσεις › …».
const siLink = () => (
  <GoLink view="templates" params={{ tab: 'duty', dsub: 'si' }}>
    Ρυθμίσεις › Σ.Ι.
  </GoLink>
);

/** The help under the switch, for the value that is on. */
function weaponHelp(v: Weapon) {
  if (v === 'armed')
    return (
      <>
        {
          'Δεν μπαίνουν ΕΑ, ΕΥ, ΕΟ, ΝΟΣ, ΣΤΕΠ, ούτε οι άοπλοι (Σ.Ι.). Ποια Σ.Ι. μπαίνουν σε κάθε υπηρεσία το ρυθμίζεις στις '
        }
        {siLink()}
      </>
    );
  if (v === 'only')
    return (
      <>
        {'Χωρίς όπλο. Μπαίνουν πρώτα οι άοπλοι· ένοπλος μόνο αν δεν υπάρχει ελεύθερος άοπλος, με προειδοποίηση. ' +
          'Ποιοι είναι άοπλοι: Σ.Ι. με «Όχι» στις ένοπλες υπηρεσίες, ΕΑ/ΕΟ εκείνη τη μέρα, «Δεν κάνει» σε όλες τις ένοπλες ('}
        {siLink()}
        {').'}
      </>
    );
  return 'Χωρίς όπλο: μπαίνει όποιος επιτρέπεται σε άοπλη υπηρεσία, ένοπλοι και άοπλοι.';
}

/**
 * «Όπλο της υπηρεσίας» (Michael 3/12, main #527): «Αυστηρά άοπλη» is not offered for «Μόνο στελέχη».
 * @decision Michael 3/12: an armed person enters a «Αυστηρά άοπλη» duty only as the last choice.
 */
export function WeaponField({ form, id }: { form: BlockFormState; id: string }) {
  const { f, set } = form;
  const v: Weapon = f.armed ? 'armed' : f.only ? 'only' : 'unarmed';
  return (
    <div className="field weapon-field">
      <span className="field__label">Όπλο της υπηρεσίας</span>
      <Segmented
        label="Όπλο της υπηρεσίας"
        value={v}
        onChange={(x: Weapon) => set({ armed: x === 'armed', only: x === 'only' })}
        items={[
          { value: 'armed', label: 'Ένοπλη' },
          { value: 'unarmed', label: 'Άοπλη' },
          ...(f.who === 'cadre' ? [] : [{ value: 'only' as const, label: 'Αυστηρά άοπλη' }]),
        ]}
      />
      <span className="field__help weapon-field__help">{weaponHelp(v)}</span>
      {f.armed && (
        <div className="field weapon-field__own">
          <label className="field__label" htmlFor={id + '-w'}>
            Όπλο
          </label>
          <Select
            id={id + '-w'}
            className="ui-input"
            value={f.weapon}
            data-tip={WEAPON_TIP}
            onChange={(e: ValueEvent) => set({ weapon: e.target.value as 'own' | 'post' })}
          >
            <option value="own">Δικό του</option>
            <option value="post">Της θέσης</option>
          </Select>
        </div>
      )}
    </div>
  );
}
