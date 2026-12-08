// Έντυπα › step «Ποιοι μπαίνουν»: the buttons «Θρήσκευμα», one per religion that somebody has (Michael, 18/11).
// Purpose: `ReligionChips`.
// Does NOT: filter the people (core/reports/candidates.ts) or list the religions (core/reports/religions.ts).
// Owner layer: renderer/pages/reports. Why: moved from screens/repReligion.ts; htm became TSX with the same markup.
// Covering test: test/rep-page.test.ts, test/religion.test.ts.
import { isPicked, religionOptions, toggleReligion } from '../../../../core/reports/religions';
import type { RepPick } from '../../../../shared/reports';
import { useStore } from '../../../shared/model';

/** The religion buttons of the pick step; nothing when nobody has a religion declared. No button pressed = all. */
export function ReligionChips({ pk, set }: { pk: RepPick; set: (x: Partial<RepPick>) => void }) {
  const { state } = useStore();
  const opts = religionOptions(state.people, state.settings.lists, pk.religions);
  if (!opts.length) return null;
  return (
    <div>
      <span className="field__label">
        {'Θρήσκευμα '}
        <small className="muted">(κανένα = όλα)</small>
      </span>
      <div className="rep-chips">
        {opts.map((g) => (
          <button
            key={g}
            type="button"
            className="ui-chip ui-chip--sm"
            aria-pressed={isPicked(pk.religions, g)}
            onClick={() => set({ religions: toggleReligion(pk.religions, g) })}
          >
            {g}
          </button>
        ))}
      </div>
    </div>
  );
}
