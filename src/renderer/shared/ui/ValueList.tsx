// The list of values under a field «text with values»: groups, rows with their value of today, and the footer.
// Purpose: `ValueList` draws the words found (`groups`), marks the active one and says «N από M τιμές»; a press puts a word.
// Does NOT: filter, move the active row or put the word (`useValueText` does); it never takes the focus from the field.
// Owner layer: renderer/shared/ui. Why: the field keeps the caret, so the list works with `aria-activedescendant`.
// Covering test: test/pc1b-value-text.test.ts.
import { createPortal } from 'react-dom';
import type { TextWord } from '../../../core/forms/textWords';
import { cx } from '../lib/cx';
import type { WordGroupRows } from '../lib/valueText';
import type { FloatPos } from './useFloat';

/** Props of `ValueList`. `flat` is the words in the order of the rows; `act` is the index of the active one. */
export interface ValueListProps {
  id: string;
  pos: FloatPos;
  groups: WordGroupRows[];
  flat: readonly TextWord[];
  act: number;
  query: string;
  total: number;
  sample: (word: string) => string;
  onPick: (w: string) => void;
  onAct: (index: number) => void;
}

/** The floating list, drawn on `document.body` so no dialog or card cuts it. */
export function ValueList(p: ValueListProps) {
  return createPortal(
    <div className="vtext__pop" style={p.pos}>
      {p.query && (
        <div className="vtext__search">
          Ψάχνεις: <b>{p.query}</b>
        </div>
      )}
      <div id={p.id} className="vtext__list" role="listbox" onMouseDown={(e) => e.preventDefault()}>
        {p.flat.length === 0 && <div className="vtext__none">Τίποτα δεν ταιριάζει</div>}
        {p.groups.map((g) => (
          <div key={g.group} role="presentation">
            <div className="vtext__grp" role="presentation">
              {g.group}
            </div>
            {g.words.map((x) => {
              const at = p.flat.indexOf(x);
              return (
                // biome-ignore lint/a11y/useKeyWithClickEvents: the keys go to the field (aria-activedescendant)
                <div
                  key={x.w}
                  id={`${p.id}-${at}`}
                  role="option"
                  tabIndex={-1}
                  aria-selected={at === p.act}
                  className={cx('vtext__opt', at === p.act && 'vtext__opt--act')}
                  onMouseEnter={() => p.onAct(at)}
                  onClick={() => p.onPick(x.w)}
                >
                  <span>{x.label}</span>
                  <i className="vtext__val">{p.sample(x.w) || 'κενό'}</i>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="vtext__foot">
        <span>
          {p.flat.length} από {p.total} τιμές
        </span>
        <span>↑↓ διάλεξε</span>
        <span>Enter βάλε</span>
        <span>Esc γράψε «{'{{'}» όπως είναι</span>
      </div>
    </div>,
    document.body,
  );
}
