// The lines of one section of the column list: a column, or a folding family of columns.
//
// Purpose: `ColItems`: tick, name, «Αριθμός | % | Και τα δύο» of a ticked one, ▲ ▼ in «Στον πίνακα» and «?».
// Does NOT: keep the ticks (the definition has them).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-setup.test.ts.
import { type ReactNode, useState } from 'react';
import { notText, type ColDef } from '../../../../../core/tableview';
import { useStore } from '../../../../shared/model';
import { type ColItem, matchRange } from '../../model/colList';
import { PctPick } from './PctPick';
import type { ColActions } from './useColActions';
import { colWords } from '../../model/shownWords';

/** The name with the typed letters bold. */
function Name({ name, query }: { name: string; query: string }) {
  const at = query ? matchRange(name, query) : null;
  if (!at) return <span className="tv__cname">{name}</span>;
  return (
    <span className="tv__cname">
      {name.slice(0, at[0])}
      <b>{name.slice(at[0], at[1])}</b>
      {name.slice(at[1])}
    </span>
  );
}

/** ▲ ▼; why aria-disabled: a `disabled` button loses the focus when the column reaches an end. */
function Moves({ col, actions }: { col: ColDef; actions: ColActions }) {
  const at = actions.cols.indexOf(col.id);
  const button = (by: -1 | 1, mark: string, word: string) => (
    <button
      type="button"
      className="tv__mv"
      aria-label={word + ' η στήλη ' + col.name}
      aria-disabled={at + by < 0 || at + by >= actions.cols.length}
      onClick={() => actions.move(col.id, by)}
    >
      {mark}
    </button>
  );
  return (
    <>
      {button(-1, '▲', 'Πιο αριστερά')}
      {button(1, '▼', 'Πιο δεξιά')}
    </>
  );
}

/** One column; `own` = a column of the user, with its «Άλλαξε» button. */
export function ColLine({ col, actions, own }: { col: ColDef; actions: ColActions; own?: ReactNode }) {
  const [help, setHelp] = useState(false);
  const { state } = useStore();
  const words = colWords(state.settings, col);
  const on = actions.cols.includes(col.id);
  const not = notText(words, actions.count);
  // why not `disabled`: such a box gets no tip
  const last = actions.last(col.id);
  return (
    <li>
      <div className="tv__col" data-own={own !== undefined ? col.id : undefined}>
        <label className="tv__tick">
          <input
            type="checkbox"
            checked={on}
            disabled={actions.closed(col.id)}
            aria-disabled={last ? true : undefined}
            data-tip={last}
            onChange={(e) => last || actions.toggle(col.id, e.target.checked)}
          />
          <Name name={col.name} query={actions.query} />
        </label>
        {on && actions.moves && <Moves col={col} actions={actions} />}
        {own}
        <button
          type="button"
          className="tv__q"
          aria-label={'Τι μετρά η στήλη ' + col.name}
          aria-expanded={help}
          onClick={() => setHelp(!help)}
        >
          ?
        </button>
      </div>
      {on && <PctPick actions={actions} id={col.id} name={col.name} />}
      {help && (
        <div className="tv__help">
          <p>{words.means}</p>
          <p>
            <b>Πώς μετριέται:</b> {words.how}
          </p>
          {not && (
            <p>
              <b>Δεν μετρά:</b> {not}
            </p>
          )}
          {words.days && (
            <p>
              <b>Άλλες μέρες:</b> {words.days}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

function Family({
  item,
  actions,
  searching,
}: {
  item: Extract<ColItem, { family: unknown }>;
  actions: ColActions;
  searching: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { family, cols } = item;
  const all = cols.every((c) => actions.cols.includes(c.id));
  const shown = open || searching;
  return (
    <li>
      <div className="tv__col tv__col--family">
        <button type="button" className="tv__fam" aria-expanded={shown} onClick={() => setOpen(!open)}>
          <span className={'tv__fold' + (shown ? ' tv__fold--open' : '')} aria-hidden="true" />
          {family.label}
        </button>
        <button type="button" className="tv__link" onClick={() => actions.family(family.id, !all)}>
          {all ? 'Καμία' : 'Όλες'}
        </button>
      </div>
      {shown && (
        <ul className="tv__clist tv__clist--sub">
          {cols.map((c) => (
            <ColLine key={c.id} col={c} actions={actions} />
          ))}
        </ul>
      )}
    </li>
  );
}

/** The lines of a section. */
export function ColItems({ items, actions, searching }: { items: ColItem[]; actions: ColActions; searching: boolean }) {
  return (
    <>
      {items.map((item) =>
        'col' in item ? (
          <ColLine key={item.col.id} col={item.col} actions={actions} />
        ) : (
          <Family key={item.family.id} item={item} actions={actions} searching={searching} />
        ),
      )}
    </>
  );
}
