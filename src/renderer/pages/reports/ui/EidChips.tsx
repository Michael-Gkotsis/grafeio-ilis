// Έντυπα › step «Ποιοι μπαίνουν»: the buttons «Ειδικότητα» (one per specialty that somebody has) and «ΕΚΕ».
// Purpose: `EidChips`, `EkeChips`.
// Does NOT: choose who is in a form (core/reports/candidates.ts) or list the specialties (core/reports/eids.ts).
// Owner layer: renderer/pages/reports. Why: moved from screens/repEid.ts; htm became TSX with the same markup.
// Covering test: test/eke.test.ts, test/rep-page.test.ts.
import { eidOptions } from '../../../../core/reports/eids';
import { eidsOf, withEids } from '../../../../core/reports/ownConds';
import { isPicked, toggleReligion } from '../../../../core/reports/religions';
import { isUnit } from '../../../../shared/mode';
import type { RepPick } from '../../../../shared/reports';
import { useStore } from '../../../shared/model';

/** Props of the chip rows: the pick of the form and the way to change it. */
interface ChipsProps {
  pk: RepPick;
  set: (x: Partial<RepPick>) => void;
}

/**
 * The specialty buttons of the pick step (the cadre in the cadre forms, else the soldiers); nothing when nobody has
 * one. @decision Michael 24/11: no button pressed = every specialty.
 */
export function EidChips({ pk, set, cadre }: ChipsProps & { cadre: boolean }) {
  const { state } = useStore();
  const opts = eidOptions(cadre ? state.cadreList : state.people, state.settings.lists, eidsOf(pk));
  if (!opts.length) return null;
  return (
    <div>
      <span className="field__label">
        {'Ειδικότητα '}
        <small className="muted">(καμία = όλες)</small>
      </span>
      <div className="rep-chips">
        {opts.map((g) => (
          <button
            key={g}
            type="button"
            className="ui-chip ui-chip--sm"
            aria-pressed={isPicked(eidsOf(pk), g)}
            onClick={() => set(withEids(pk, toggleReligion(eidsOf(pk), g)))}
          >
            {g}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * The ΕΚΕ buttons of the pick step: only for soldiers (`on`), only in unit mode; judged on the day of the form.
 * @decision Michael 24/11. @see test/eke.test.ts
 */
export function EkeChips({ pk, set, on }: ChipsProps & { on: boolean }) {
  const { state } = useStore();
  if (!on || !isUnit(state.settings)) return null;
  const opts: [RepPick['eke'], string][] = [
    [undefined, 'Όλοι'],
    ['in', 'Μόνο σε ΕΚΕ'],
    ['out', 'Χωρίς ΕΚΕ'],
  ];
  return (
    <div data-eke="">
      <span className="field__label">
        {'ΕΚΕ '}
        <small className="muted">(κρίνεται για τη μέρα του εντύπου)</small>
      </span>
      <div className="rep-chips">
        {opts.map(([v, l]) => (
          <button
            key={l}
            type="button"
            className="ui-chip ui-chip--sm"
            aria-pressed={pk.eke === v}
            onClick={() => set({ eke: v })}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}
