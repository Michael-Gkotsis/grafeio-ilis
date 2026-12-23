// «Δικές μου στήλες» at the end of the column list.
//
// Purpose: `useOwnLines` = the own columns of this table and of the other views of this office; `OwnSection` draws them.
// Does NOT: make or change a formula (the window «Δική μου στήλη» does).
// Owner layer: renderer/pages/tableview.
// Why: a column made in one view can be used in another; a tick copies it into this table.
// Covering test: test/tableview-own-screen.test.ts.
import { useState } from 'react';
import { type ColDef, colsIn, MAX_COLS, MAX_OWN_COLS, type OwnCol } from '../../../../../core/tableview';
import { useStore } from '../../../../shared/model';
import { addCol, colOf, dropCol } from '../../model/edit';
import { copyOwn, otherOwns } from '../../model/ownEdit';
import { idShown } from '../../model/shownCols';
import type { TableviewModel } from '../../model/useTableview';
import { ColLine } from './ColLines';
import type { ColActions } from './useColActions';

/** A line of the section: `mine` = the column is already part of this table. */
export interface OwnLine {
  own: OwnCol;
  col: ColDef;
  mine: boolean;
}

/** The own columns of this table first, then those of the other views that fit these rows. */
export function useOwnLines(m: TableviewModel): OwnLine[] {
  const { state } = useStore();
  const mine = m.def.own ?? [];
  // a formula that reads a column of a closed function is not offered
  const others = otherOwns(state, m.def, m.views.list, m.allOffices).filter((own) =>
    colsIn(own.f).every((id) => idShown(state.settings, id)),
  );
  const all = [...mine, ...others];
  const def = { row: m.def.row, own: all };
  return all.flatMap((own) => {
    const col = colOf(state, def, own.id);
    return col ? [{ own, col, mine: mine.includes(own) }] : [];
  });
}

/** The section. */
export function OwnSection({ m, lines, actions }: { m: TableviewModel; lines: OwnLine[]; actions: ColActions }) {
  const { state } = useStore();
  const [open, setOpen] = useState(true);
  const shownCount = lines.filter((l) => actions.cols.includes(l.col.id)).length;
  const full = actions.cols.length >= MAX_COLS;
  const toggle = (l: OwnLine) => (id: string, on: boolean) =>
    m.setup.change((d) => (!on ? dropCol(d, id) : l.mine ? addCol(state, d, id) : copyOwn(d, l.own)), true);
  const closed = (l: OwnLine) => (id: string) =>
    actions.cols.includes(id)
      ? actions.cols.length <= 1
      : full || (!l.mine && (m.def.own?.length ?? 0) >= MAX_OWN_COLS);
  return (
    <section>
      <h3 className="tv__csec">
        <button type="button" className="tv__csec-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className={'tv__fold' + (open ? ' tv__fold--open' : '')} aria-hidden="true" />
          Δικές μου στήλες
          <span className="tv__csec-n">
            {shownCount} από {lines.length}
          </span>
        </button>
      </h3>
      {open && (
        <ul className="tv__clist">
          {lines.map((l) => (
            <ColLine
              key={l.col.id}
              col={l.col}
              actions={{ ...actions, toggle: toggle(l), closed: closed(l) }}
              own={
                l.mine ? (
                  <button
                    type="button"
                    className="tv__link"
                    aria-label={'Άλλαξε τη στήλη ' + l.col.name}
                    onClick={() => m.open({ k: 'own', id: l.col.id })}
                  >
                    Άλλαξε
                  </button>
                ) : null
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
}
