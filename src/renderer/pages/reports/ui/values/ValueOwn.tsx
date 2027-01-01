// Έντυπα › «Πίνακας με αριθμούς», «Μόνο κάποιοι…»: the conditions on own fields («Δικά μου πεδία») of one count.
// The rows are those of «Ποιοι μπαίνουν» (ui/steps/PickOwn.tsx); all conditions must hold.
// Purpose: `OwnFilter`.
// Does NOT: judge a person (core/reports) or write the term (ValueTerms.tsx).
// Owner layer: renderer/pages/reports. Why: a count takes the same conditions as the rows of a table.
// Covering test: test/of-s3b-step.test.ts.
import type { OwnCond, RepPick } from '../../../../../core/model/reportTypes';
import { ownList, withOwn } from '../../../../../core/reports/ownConds';
import type { AppState } from '../../../../../shared/domain';
import { sideShown } from '../../../../shared/lib/functions';
import { Select } from '../../../../shared/ui';
import { addOwnCond, freeOwnFields } from '../../model/ownPick';
import { ownLines } from '../steps/PickOwn';

/** Props of `OwnFilter`: the conditions of the count and the way to change them. */
export interface OwnFilterProps {
  s: AppState;
  list?: OwnCond[];
  set: (list: OwnCond[]) => void;
}

/** The rows of the conditions and the list that adds one; nothing in an office with no own field. */
export function OwnFilter({ s, list, set }: OwnFilterProps) {
  // the pure functions of the step work on a pick: one that holds only these conditions
  const pk = withOwn<RepPick>({ from: 'all', mode: 'all' }, list ?? []);
  const put = (next: Partial<RepPick>) => set(ownList({ ...pk, ...next }));
  const all = [
    ...(sideShown(s.settings, 'p') ? freeOwnFields(s, pk, true) : []),
    ...(sideShown(s.settings, 'c') ? freeOwnFields(s, pk, false) : []),
  ];
  const free = all.filter((f, i) => all.findIndex((x) => x.id === f.id) === i);
  if (!list?.length && !free.length) return null;
  return (
    <div className="repvals__own">
      {ownLines({ state: s, pk, set: put })}
      {free.length > 0 && (
        <Select
          className="ui-select"
          aria-label="Όρος σε δικό σου πεδίο"
          value=""
          onChange={(e) => {
            const f = free.find((x) => x.id === e.target.value);
            if (f) put(addOwnCond(pk, f));
          }}
        >
          <option value="">Όρος σε δικό σου πεδίο…</option>
          {free.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </Select>
      )}
    </div>
  );
}
