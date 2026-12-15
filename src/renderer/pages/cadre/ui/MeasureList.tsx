// The list of measures at the left of Στελέχη › «Ευεργετικά Μέτρα» (B13): the four built-in ones, then the own ones.
// Purpose: `MeasureList` draws one button per measure (name and the line «βασικό · 1 στέλεχος · λήγει 31/01»), «+ Νέο μέτρο»,
//   the switch of the hidden ones and the note about the first four.
// Does NOT: hold state or open a window itself (the callbacks do) or hold a rule (model/measuresView.ts).
// Owner layer: renderer/pages/cadre. Why: PA.4 (Michael 15/12, B13).
// Covering test: test/pa4-measures-screen.test.ts.
import type { MeasureItem } from '../../../../core/cadre/measureList';
import { Button } from '../../../shared/ui';
import { Writable } from '../../../shared/model';
import { BASIC_NOTE, listLine } from '../model/measuresView';

/** Props of `MeasureList`. */
export interface MeasureListProps {
  items: MeasureItem[];
  openId: string;
  hiddenCount: number;
  showHidden: boolean;
  onShowHidden: (on: boolean) => void;
  onPick: (id: string) => void;
  onNew: () => void;
}

/** The list. */
export function MeasureList({ items, openId, hiddenCount, showHidden, onShowHidden, onPick, onNew }: MeasureListProps) {
  return (
    <div className="meas__list">
      <ul className="meas__items" aria-label="Ευεργετικά μέτρα">
        {items.map((it) => (
          <li key={it.id}>
            <button
              type="button"
              className="meas__item"
              aria-current={it.id === openId ? 'true' : undefined}
              onClick={() => onPick(it.id)}
            >
              <b>{it.name}</b>
              <small>{listLine(it)}</small>
            </button>
          </li>
        ))}
      </ul>
      <Writable>
        <Button variant="outline" onClick={onNew}>
          + Νέο μέτρο
        </Button>
      </Writable>
      {hiddenCount > 0 && (
        <label className="check">
          <input type="checkbox" checked={showHidden} onChange={(e) => onShowHidden(e.target.checked)} />
          <span>Δείξε και τα κρυμμένα ({hiddenCount})</span>
        </label>
      )}
      <p className="note">{BASIC_NOTE}</p>
    </div>
  );
}
