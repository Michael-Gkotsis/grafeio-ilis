// The list of «+ Στήλη…» with its search, in place under the keys.
//
// Purpose: `ColPicker`.
// Does NOT: decide which columns a formula can name (the parent gives them).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-own-screen.test.ts.
import { useState } from 'react';
import { matches } from '../../../../shared/ui/dropdown';
import type { FormulaTerm, RowWords } from './terms';

/** The list. */
export function ColPicker({
  terms,
  rows,
  onPick,
}: {
  terms: FormulaTerm[];
  rows?: RowWords;
  onPick: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const found = query.trim() ? terms.filter((t) => matches(t.name, query) || matches(t.section, query)) : terms;
  const sections = [...new Set(found.map((t) => t.section))];
  return (
    <div className="tv__picker">
      <input
        type="search"
        className="ui-input tv__search"
        placeholder={rows?.find ?? 'Βρες στήλη…'}
        aria-label={rows ? rows.find : 'Βρες στήλη για τον τύπο'}
        // biome-ignore lint/a11y/noAutofocus: opened by a press, the next thing is to type
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {!found.length && (
        <p className="tv__note">
          {rows?.none ?? 'Καμία στήλη'} με «{query.trim()}»
        </p>
      )}
      <div className="tv__picker-list">
        {sections.map((s) => (
          <div key={s}>
            {s && <p className="tv__picker-sec">{s}</p>}
            {found
              .filter((t) => t.section === s)
              .map((t) => (
                <button key={t.id} type="button" className="tv__picker-col" onClick={() => onPick(t.id)}>
                  {t.name}
                </button>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}
