// The board of Ρυθμίσεις › Σήμερα: the widgets in their order on a grid of four columns, and «+ Πρόσθεσε».
//
// Purpose: `Board`: a press picks a widget, a drag moves it; `do` and `now` show their tiles. In a narrow window the
//   panel is a row of the board, right under the picked widget.
// Does NOT: change the page itself (the panel's buttons do all that a drag does).
// Owner layer: renderer/pages/settings.
// Covering test: test/today-board-screen.test.ts.
import { Fragment, type DragEvent, type ReactNode } from 'react';
import { Writable } from '../../../../../shared/model';
import { cx } from '../../../../../shared/lib/cx';
import type { BoardItem } from '../../../model/todayBoard';

interface BoardProps {
  items: BoardItem[];
  /** The picked widget, or 'add'. */
  picked: string;
  readOnly: boolean;
  /** The panel, when it has no room at the side; missing = it is drawn there. */
  panel?: ReactNode;
  onPick: (id: string) => void;
  onDrop: (id: string, target: string) => void;
}

function Tile({ item, picked, readOnly, onPick, onDrop }: Omit<BoardProps, 'items' | 'panel'> & { item: BoardItem }) {
  return (
    <li className={'twset__cell twset__cell--' + item.size}>
      <button
        type="button"
        className="twset__tile"
        data-widget={item.id}
        aria-pressed={picked === item.id}
        draggable={!readOnly}
        onClick={() => onPick(item.id)}
        onDragStart={(e: DragEvent) => {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', item.id);
        }}
        onDragOver={(e: DragEvent) => !readOnly && e.preventDefault()}
        onDrop={(e: DragEvent) => {
          e.preventDefault();
          if (!readOnly) onDrop(e.dataTransfer.getData('text/plain'), item.id);
        }}
      >
        <span className="twset__grip" aria-hidden="true">
          ⠿
        </span>
        <span className="twset__body">
          <span className="twset__name">{item.name}</span>
          {item.chips.length > 0 && (
            <span className="twset__chips">
              {item.chips.map((chip) => (
                <span key={chip} className="twset__chip">
                  {chip}
                </span>
              ))}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

export function Board({ items, panel, ...rest }: BoardProps) {
  const under = panel && (
    <li key="panel" className="twset__in">
      {panel}
    </li>
  );
  return (
    <ul className="twset__board" aria-label="Η σειρά στο Σήμερα">
      {items.map((item) => (
        <Fragment key={item.id}>
          <Tile item={item} {...rest} />
          {rest.picked === item.id && under}
        </Fragment>
      ))}
      <Writable>
        <li className="twset__cell twset__cell--l">
          <button
            type="button"
            className={cx('twset__tile', 'twset__add')}
            aria-pressed={rest.picked === 'add'}
            onClick={() => rest.onPick('add')}
          >
            + Πρόσθεσε
          </button>
        </li>
        {rest.picked === 'add' && under}
      </Writable>
    </ul>
  );
}
