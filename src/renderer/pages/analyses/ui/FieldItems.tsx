// «ΠΡΟΣΘΕΣΕ ΣΤΟΙΧΕΙΟ»: the search box and the list of terms the engine can use for this field.
//
// Purpose: `FieldItems` shows the typed search and the terms as «+ …» buttons in three columns; a press adds the term to the
//   formula row.
// Does NOT: build the formula or choose which terms fit (model/fieldTerms.ts).
// Owner layer: renderer/pages/analyses. Why: mockup s4; the user presses a term, never types one.
// Covering test: test/analyses-own-field-screen.test.ts.
import type { Token } from '../model/fieldDraft';
import type { TermChoice } from '../model/fieldTerms';

const SHOWN = 30;
/** The list. `choices` is already cut by the search. */
export function FieldItems({
  choices,
  search,
  setSearch,
  press,
}: {
  choices: TermChoice[];
  search: string;
  setSearch: (s: string) => void;
  press: (t: Token) => void;
}) {
  return (
    <section className="an__items" aria-label="Πρόσθεσε στοιχείο">
      <label className="an__items-head">
        <span>ΠΡΟΣΘΕΣΕ ΣΤΟΙΧΕΙΟ · αναζήτηση:</span>
        <input
          className="ui-input an__items-find"
          aria-label="Αναζήτηση στοιχείου"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {choices.length === 0 && <p className="an__note">Τίποτα δεν ταιριάζει.</p>}
      <div className="an__items-grid">
        {choices.slice(0, SHOWN).map((c) => (
          <button key={c.key} type="button" className="an__item" onClick={() => press({ k: 'item', item: c.item })}>
            + {c.label}
          </button>
        ))}
      </div>
      {choices.length > SHOWN && (
        <p className="an__note">Γράψε στην αναζήτηση για να βρεις τα υπόλοιπα ({choices.length - SHOWN}).</p>
      )}
    </section>
  );
}
