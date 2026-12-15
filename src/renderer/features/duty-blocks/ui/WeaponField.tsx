// The section «Όπλο» of the service form: «Ένοπλη», «Άοπλη» or «Αυστηρά άοπλη», who is unarmed, and the weapon of an
// armed duty.
//
// Purpose: `WeaponField`: three option cards (main #527 made the «Ένοπλη» checkbox a three-way choice; main #531 made
//   it cards with a line of help each), the line «Ποιοι είναι άοπλοι» with how many are unarmed today, and the «Όπλο»
//   choice (δικό του / της θέσης) of an armed duty.
// Does NOT: save anything (the dialogs run the command), decide who enters (core/duty/unarmed.ts `strictOnly`) or draw
//   the unarmed seats of an armed duty (UnarmedField.tsx).
// Owner layer: renderer/features/duty-blocks. Why: port of main #527 and #531 in the rewrite design (BEM
//   `weapon-field`); a file of its own, because BlockForm.tsx is near its size limit.
// Covering test: test/strict-unarmed-service.test.ts, test/screens-dialogs-shell.test.ts.
import { useMemo } from 'react';
import { isUnarmed } from '../../../../core/duty/unarmed';
import { useStore } from '../../../shared/model';
import { tipProps } from '../../../shared/lib/fieldTips';
import { GoLink, Select, type ValueEvent } from '../../../shared/ui';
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

/** The three choices: value, title and one line of help. «Αυστηρά άοπλη» is not offered for «Μόνο στελέχη». */
const OPTIONS: [Weapon, string, string][] = [
  ['armed', 'Ένοπλη', 'Δεν μπαίνουν ΕΑ, ΕΥ, ΕΟ, ΝΟΣ, ΣΤΕΠ, ούτε οι άοπλοι (Σ.Ι.).'],
  ['unarmed', 'Άοπλη', 'Χωρίς όπλο: μπαίνει όποιος επιτρέπεται σε άοπλη υπηρεσία, ένοπλος ή άοπλος.'],
  [
    'only',
    'Αυστηρά άοπλη',
    'Χωρίς όπλο. Μπαίνουν πρώτα οι άοπλοι· ένοπλος μόνο αν δεν υπάρχει ελεύθερος άοπλος, με προειδοποίηση.',
  ],
];

/** How many active soldiers are unarmed today (the same rule as the auto-fill); counted only while «Όπλο» is open. */
function UnarmedNow() {
  const { state, today } = useStore();
  const n = useMemo(() => state.people.filter((p) => p.active && isUnarmed(state, today, p.id)).length, [state, today]);
  return (
    <span className="weapon-field__now">
      Τώρα: {n} {n === 1 ? 'άοπλος' : 'άοπλοι'}
    </span>
  );
}

/**
 * «Όπλο της υπηρεσίας» (Michael 3/12, main #527 and #531).
 * @param open - the section is open: only then it counts the unarmed of today
 * @decision Michael 3/12: an armed person enters a «Αυστηρά άοπλη» duty only as the last choice.
 */
export function WeaponField({ form, id, open }: { form: BlockFormState; id: string; open: boolean }) {
  const { f, set } = form;
  const v: Weapon = f.armed ? 'armed' : f.only ? 'only' : 'unarmed';
  return (
    <>
      <div className="field">
        <span className="field__label" {...tipProps('block.weapon')}>
          Όπλο της υπηρεσίας
        </span>
        {/* biome-ignore lint/a11y/useSemanticElements: a fieldset adds border and legend styling */}
        <div className="weapon-field__opts" role="group" aria-label="Όπλο της υπηρεσίας">
          {OPTIONS.filter(([x]) => x !== 'only' || f.who !== 'cadre').map(([x, title, help]) => (
            <button
              key={x}
              type="button"
              className="weapon-field__opt"
              aria-pressed={v === x}
              onClick={() => set({ armed: x === 'armed', only: x === 'only' })}
            >
              <b>{title}</b>
              <small>{help}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="weapon-field__who">
        <span>
          {'Ποιοι είναι άοπλοι: Σ.Ι. με «Όχι» στις ένοπλες υπηρεσίες, ΕΑ/ΕΟ εκείνη τη μέρα, ή «Δεν κάνει» σε όλες τις ' +
            'ένοπλες. Το ρυθμίζεις στις '}
          {siLink()}
        </span>
        {open && <UnarmedNow />}
      </div>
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
    </>
  );
}
