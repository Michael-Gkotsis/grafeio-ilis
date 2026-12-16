// The small menu of a chip: the forms of a date, «Βγάλε την τιμή» and «Άλλη τιμή…».
// Purpose: `ValueChipMenu` opens under the chip a person pressed (or reached with Alt+↓) and answers with the word to put.
// Does NOT: change the text (the field does), or know which words exist (it gets the forms from `DATE_FORMS`).
// Owner layer: renderer/shared/ui. Why: the same menu works with the mouse and with the arrow keys.
// Covering test: test/pc1b-value-text.test.ts.
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { DATE_FORMS, hasDateForms } from '../lib/valueText';
import { useFloat } from './useFloat';

/** Props of `ValueChipMenu`. */
export interface ValueChipMenuProps {
  /** The chip the menu belongs to. */
  anchor: HTMLElement;
  /** The word of the chip, e.g. '{date}'. */
  w: string;
  sample: (word: string) => string;
  /** Put another form of the same value. */
  onForm: (w: string) => void;
  onRemove: () => void;
  onOther: () => void;
  onClose: () => void;
}

/** The menu, drawn on `document.body`. The first row has the focus; ↑↓ move, Esc closes. */
export function ValueChipMenu(p: ValueChipMenuProps) {
  const box = useRef<HTMLDivElement>(null);
  const pos = useFloat({ current: p.anchor }, true);
  const ready = pos !== null;
  useEffect(() => {
    if (!ready) return;
    box.current?.querySelector<HTMLElement>('button')?.focus();
    const away = (e: MouseEvent) => {
      if (e.target instanceof Node && !box.current?.contains(e.target)) p.onClose();
    };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [ready]);
  const onKey = (e: KeyboardEvent) => {
    const rows = [...(box.current?.querySelectorAll('button') ?? [])];
    const at = rows.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown') rows[(at + 1) % rows.length]?.focus();
    else if (e.key === 'ArrowUp') rows[(at - 1 + rows.length) % rows.length]?.focus();
    else if (e.key === 'Escape' || e.key === 'Tab') p.onClose();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  if (!pos) return null;
  return createPortal(
    <div ref={box} className="vtext__pop vtext__menu" style={pos} role="menu" onKeyDown={onKey}>
      {hasDateForms(p.w) && (
        <>
          <div className="vtext__grp" role="presentation">
            Πώς γράφεται
          </div>
          {DATE_FORMS.map((f) => (
            <button key={f.w} type="button" role="menuitem" className="vtext__opt" onClick={() => p.onForm(f.w)}>
              <span>{p.sample(f.w)}</span>
              <i className="vtext__val">{f.name}</i>
            </button>
          ))}
        </>
      )}
      <div className="vtext__foot vtext__foot--rows">
        <button type="button" role="menuitem" className="vtext__act" onClick={p.onRemove}>
          Βγάλε την τιμή
        </button>
        <button type="button" role="menuitem" className="vtext__act" onClick={p.onOther}>
          Άλλη τιμή…
        </button>
      </div>
    </div>,
    document.body,
  );
}
