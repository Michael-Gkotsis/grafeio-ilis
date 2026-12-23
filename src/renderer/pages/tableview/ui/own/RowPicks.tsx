// «Από ποιες γραμμές» of the window «Δική μου γραμμή»: ticks, or a first and a second row.
//
// Purpose: `RowPicks`.
// Does NOT: make the formula (model/rowDraft.ts).
// Owner layer: renderer/pages/tableview.
// Why: «Διαφορά» and «Ποσοστό» depend on the order, so they ask «Πρώτη» and «Δεύτερη»; the others only which rows.
// Covering test: test/tableview-own-row-screen.test.ts.
import { useState } from 'react';
import { rowKeyName } from '../../../../../core/tableview';
import { matches } from '../../../../shared/ui/dropdown';
import { Select } from '../../../../shared/ui';
import { takesTwo } from '../../model/rowDraft';
import type { OwnRowModel } from '../../model/useOwnRow';
import type { RowChoice } from '../../model/useRowChoices';

/** More rows than this get a search. */
const SEARCH_OVER = 12;
/** Names up to this length go in two columns. */
const SHORT = 18;
/** The word between the two columns of a kind with two. */
const BETWEEN = { diff: 'μείον', div: 'διά', pct: 'ως ποσοστό του' } as const;

/** The rows to offer, and after them the chosen ones the table does not have (so they can be taken out). */
function offered(own: OwnRowModel): RowChoice[] {
  const have = new Set(own.choices.map((c) => c.id));
  const gone = own.choices.length ? own.draft.picks.filter((k) => k && !have.has(k)) : [];
  return [...own.choices, ...gone.map((id) => ({ id, name: rowKeyName(id) }))];
}

function Ordered({ own }: { own: OwnRowModel }) {
  const list = offered(own);
  const kind = own.draft.kind as 'diff' | 'pct';
  const put = (at: number, id: string) =>
    own.change({ picks: [0, 1].map((i) => (i === at ? id : (own.draft.picks[i] ?? ''))) });
  return (
    <div className="tv__own-picks">
      {['Πρώτη', 'Δεύτερη'].map((label, i) => (
        <div key={label}>
          {i === 1 && <p className="tv__own-between">{BETWEEN[kind]}</p>}
          <Select
            aria-label={label + ' ' + own.word}
            value={own.draft.picks[i] ?? ''}
            onChange={(e) => put(i, e.target.value)}
          >
            <option value="">{label + ' ' + own.word}</option>
            {list.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
      ))}
    </div>
  );
}

function Ticks({ own }: { own: OwnRowModel }) {
  const [query, setQuery] = useState('');
  const all = offered(own);
  const found = query.trim() ? all.filter((c) => matches(c.name, query)) : all;
  const many = own.word === 'στήλη' ? 'στήλες' : 'γραμμές';
  const two = all.every((c) => c.name.length <= SHORT);
  const chosen = new Set(own.draft.picks);
  const tick = (id: string, on: boolean) =>
    own.change({ picks: on ? [...own.draft.picks.filter(Boolean), id] : own.draft.picks.filter((k) => k !== id) });
  return (
    <>
      {all.length > SEARCH_OVER && (
        <input
          type="search"
          className="ui-input tv__search"
          placeholder={'Βρες ' + own.word + '…'}
          aria-label={'Βρες ' + own.word + ' για τον τύπο'}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      {!found.length && query.trim() && (
        <p className="tv__note">
          Δεν βρέθηκαν {many} με «{query.trim()}»
        </p>
      )}
      <div className={'tv__rowticks' + (two ? ' tv__rowticks--two' : '')}>
        {found.map((c) => (
          <label key={c.id} className="tv__tick">
            <input type="checkbox" checked={chosen.has(c.id)} onChange={(e) => tick(c.id, e.target.checked)} />
            <span>{c.name}</span>
          </label>
        ))}
      </div>
    </>
  );
}

/** The part of the chosen kind. */
export function RowPicks({ own }: { own: OwnRowModel }) {
  return (
    <>
      <h3 className="tv__lbl">{'Από ποιες ' + (own.word === 'στήλη' ? 'στήλες' : 'γραμμές')}</h3>
      {takesTwo(own.draft.kind) ? <Ordered own={own} /> : <Ticks own={own} />}
    </>
  );
}
