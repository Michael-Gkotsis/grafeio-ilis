// One side of the window «Δικό μου μέγεθος»: its operation, its number field and its «Μόνο κάποιοι…» chips.
//
// Purpose: `FormulaPart` edits one `PartDraft`: «Πλήθος» / «Άθροισμα»… (a number operation also asks its field) and the
//   chips of the filters of that part, with «+ Πρόσθεσε» (the caller opens the filter window).
// Does NOT: build a filter (FilterDialog does) or know the other side.
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-formula.test.ts.
import { MAX_PART_FILTERS } from '../../../../core/analytics/formula';
import type { SourceId } from '../../../../core/analytics/types';
import { Select } from '../../../shared/ui';
import { withPartField, withPartKind, partKinds, type PartDraft } from '../model/formula';
import { filterText, numberFields } from '../model/words';

/** The side called `title` («Πρώτο» / «Δεύτερο»). */
export function FormulaPart({
  title,
  src,
  part,
  onChange,
  onAdd,
}: {
  title: string;
  src: SourceId;
  part: PartDraft;
  onChange: (p: PartDraft) => void;
  onAdd: () => void;
}) {
  const num = numberFields(src);
  const needsField = part.kind !== 'count' && part.kind !== 'distinct';
  return (
    <section className="anf__part" aria-label={title}>
      <b className="anf__title">{title}</b>
      <div className="anf__row">
        <Select
          className="ui-select an__pill"
          aria-label={title + ': πράξη'}
          value={part.kind}
          onChange={(e) => onChange(withPartKind(part, e.target.value as PartDraft['kind'], src))}
        >
          {partKinds(src).map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </Select>
        {needsField && (
          <Select
            className="ui-select an__pill"
            aria-label={title + ': αριθμητικό πεδίο'}
            value={part.field}
            onChange={(e) => onChange(withPartField(part, e.target.value))}
          >
            {num.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </Select>
        )}
      </div>
      <div className="anf__row">
        <span className="an__note">Μόνο κάποιοι…</span>
        {part.only.map((f, i) => (
          <span key={f.field} className="an__chip">
            {filterText(src, f)}
            <button
              type="button"
              className="an__chip-x"
              aria-label={'Βγάλε το φίλτρο: ' + filterText(src, f)}
              onClick={() => onChange({ ...part, only: part.only.filter((_, k) => k !== i) })}
            >
              ×
            </button>
          </span>
        ))}
        {part.only.length < MAX_PART_FILTERS && (
          <button type="button" className="an__add" aria-label={title + ': πρόσθεσε φίλτρο'} onClick={onAdd}>
            + Πρόσθεσε
          </button>
        )}
      </div>
    </section>
  );
}
