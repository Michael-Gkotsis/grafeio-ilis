// The ticks of a widget: its tiles (with their order) or the kinds of jobs.
//
// Purpose: `ChoiceList`: a tick per row; with `order`, the ticked rows have ▲ ▼ and can be dragged.
// Does NOT: sort or store (the model does both).
// Owner layer: renderer/pages/settings.
// Covering test: test/today-board-screen.test.ts.
import type { DragEvent } from 'react';
import { Button } from '../../../../../shared/ui';
import type { ChoiceRow } from '../../../model/todayBoard';
import { useKeepFocus } from './useKeepFocus';

/** What the arrows and a drag do; missing = the rows have no order. */
export interface ChoiceOrder {
  move: (key: string, by: -1 | 1) => void;
  drop: (key: string, target: string) => void;
}

interface ArrowsProps {
  row: ChoiceRow;
  first: boolean;
  last: boolean;
  move: ChoiceOrder['move'];
  keep: (button: HTMLButtonElement) => void;
}

function Arrows({ row, first, last, move, keep }: ArrowsProps) {
  const arrow = (by: -1 | 1, sign: string, words: string, off: boolean) => (
    <Button
      variant="outline"
      size="sm"
      className="twset__arrow"
      data-move=""
      disabled={off}
      why={by < 0 ? 'Είναι ήδη στην αρχή' : 'Είναι ήδη στο τέλος'}
      aria-label={words + ': ' + row.label}
      onClick={(e) => {
        keep(e.currentTarget);
        move(row.key, by);
      }}
    >
      {sign}
    </Button>
  );
  return (
    <span className="twset__arrows">
      {arrow(-1, '▲', 'Πιο πριν', first)}
      {arrow(1, '▼', 'Πιο μετά', last)}
    </span>
  );
}

/** The dragged key travels as text, as in «Ομάδες» of Στελέχη. */
const dragProps = (key: string, drop: ChoiceOrder['drop']) => ({
  draggable: true,
  onDragStart: (e: DragEvent<HTMLLIElement>) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', key);
  },
  onDragOver: (e: DragEvent<HTMLLIElement>) => e.preventDefault(),
  onDrop: (e: DragEvent<HTMLLIElement>) => {
    e.preventDefault();
    drop(e.dataTransfer.getData('text/plain'), key);
  },
});

interface ChoiceListProps {
  title: string;
  rows: ChoiceRow[];
  onTick: (key: string, on: boolean) => void;
  order?: ChoiceOrder;
}

export function ChoiceList({ title, rows, onTick, order }: ChoiceListProps) {
  const ticked = order ? rows.filter((r) => r.on) : [];
  const keep = useKeepFocus(ticked.map((r) => r.key).join());
  return (
    <fieldset className="twset__k">
      <legend className="twset__h4">{title}</legend>
      <ul className="twset__rows">
        {rows.map((row) => {
          const at = ticked.indexOf(row);
          return (
            <li key={row.key} className="twset__row" {...(at >= 0 && order ? dragProps(row.key, order.drop) : {})}>
              <label className="twset__tick">
                <input
                  type="checkbox"
                  className="ui-check"
                  checked={row.on}
                  onChange={(e) => onTick(row.key, e.target.checked)}
                />
                <span>{row.label}</span>
              </label>
              {at >= 0 && order && (
                <Arrows row={row} first={at === 0} last={at === ticked.length - 1} move={order.move} keep={keep} />
              )}
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
