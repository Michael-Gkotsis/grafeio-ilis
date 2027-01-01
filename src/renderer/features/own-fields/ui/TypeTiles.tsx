// The nine types of an own field as tiles, three in a row.
//
// Purpose: `TypeTiles`: the chosen one has `aria-pressed` and a ✓; a type the field cannot take any more is closed.
// Does NOT: decide which types are closed (model/view.ts `typeAllowed`).
// Owner layer: renderer/features/own-fields.
// Covering test: test/own-fields-types-ui.test.ts.
import { OWN_TYPES, TYPE_WORD, type OwnType } from '../../../../core/people/ownFields';

/** Props of `TypeTiles`. */
export interface TypeTilesProps {
  value: OwnType;
  allowed: (t: OwnType) => boolean;
  onPick: (t: OwnType) => void;
}

export function TypeTiles({ value, allowed, onPick }: TypeTilesProps) {
  const locked = OWN_TYPES.some((t) => !allowed(t));
  return (
    <div className="field">
      <span className="field__label">Τι γράφεις</span>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset adds border and legend styling */}
      <div className="ownf__tiles" role="group" aria-label="Τι γράφεις">
        {OWN_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            className="ownf__tile"
            aria-pressed={value === t}
            disabled={!allowed(t)}
            onClick={() => onPick(t)}
          >
            {TYPE_WORD[t]}
            {value === t && <span aria-hidden="true"> ✓</span>}
          </button>
        ))}
      </div>
      {locked && <small className="muted">Το πεδίο έχει τιμές, γι’ αυτό το είδος του δεν αλλάζει.</small>}
    </div>
  );
}
