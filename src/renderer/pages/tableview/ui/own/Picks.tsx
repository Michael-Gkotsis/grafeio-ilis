// The columns of the simple kinds: a list to choose each one from.
//
// Purpose: `Picks` = «Άθροισμα» and «Μέσος όρος» (2 to 12 columns), or two columns with «μείον», «διά», «ως ποσοστό του».
// Does NOT: make the formula (model/ownDraft.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-own-screen.test.ts.
import type { ColText } from '../../../../../core/tableview';
import { Select } from '../../../../shared/ui';
import { BETWEEN, MAX_PICKS, picksFor } from '../../model/ownDraft';
import type { OwnColModel } from '../../model/useOwnCol';

/** The options of the columns, under their sections. A function: `Select` reads `<optgroup>` elements only. */
const colOptions = (terms: ColText[]) =>
  [...new Set(terms.map((t) => t.section))].map((s) => (
    <optgroup key={s} label={s}>
      {terms
        .filter((t) => t.section === s)
        .map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
    </optgroup>
  ));

/** The lists of the chosen kind. */
export function Picks({ own }: { own: OwnColModel }) {
  const d = own.draft;
  const picks = picksFor(d);
  const between = d.kind === 'diff' || d.kind === 'div' || d.kind === 'pct' ? BETWEEN[d.kind] : '';
  const put = (at: number, id: string) => own.change({ picks: picks.map((p, i) => (i === at ? id : p)) });
  return (
    <div className="tv__own-picks">
      {picks.map((value, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the place is what a list stands for
        <div key={i}>
          {i === 1 && between && <p className="tv__own-between">{between}</p>}
          <div className="tv__own-pick">
            <Select aria-label={'Στήλη ' + (i + 1)} value={value} onChange={(e) => put(i, e.target.value)}>
              <option value="">Διάλεξε στήλη</option>
              {colOptions(own.terms)}
            </Select>
            {i > 1 && (
              <button
                type="button"
                className="tv__x"
                aria-label={'Βγάλε τη στήλη ' + (i + 1)}
                onClick={() => own.change({ picks: picks.filter((_, k) => k !== i) })}
              >
                ×
              </button>
            )}
          </div>
        </div>
      ))}
      {!between && picks.length < MAX_PICKS && (
        <button type="button" className="tv__link" onClick={() => own.change({ picks: [...picks, ''] })}>
          + Κι άλλη στήλη
        </button>
      )}
    </div>
  );
}
