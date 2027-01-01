// A cell that shows text and turns into its fields when it is pressed.
// Purpose: `EditCell`: a button with the value; pressing it draws the fields in the same cell; they go away when the
//   cursor leaves the cell. With «Γράψε στον πίνακα» the caller draws the fields at once and does not use this.
// Does NOT: save anything (the fields do) or keep the value.
// Owner layer: renderer/pages/weapons. Why: new look, step 1: text in place of 730 boxes.
// Covering test: test/weapons-look-screen.test.ts.
import type { FocusEvent, MouseEvent, ReactNode } from 'react';
import type { WeaponField } from '../model/view';

/** Props of `EditCell`. */
export interface EditCellProps {
  /** The fields this cell edits, the one a plain press opens first (e.g. `rack wpos`). */
  fields: WeaponField[];
  /** Row of the table. */
  i: number;
  /** The field that has the cursor, or `null` while the cell shows text. */
  open: WeaponField | null;
  onOpen: (f: WeaponField) => void;
  onClose: () => void;
  /** The text shown while closed. */
  show: ReactNode;
  /** Accessible name of the closed cell. */
  label: string;
  tip?: string;
  /** The fields, drawn while open; `f` is the one that takes the cursor. */
  children: (f: WeaponField) => ReactNode;
}

/** Did the focus move to the list of a drop-down of this cell (it is drawn in a portal)? */
const inList = (to: EventTarget | null) => to instanceof Element && !!to.closest('.ui-dd__pop');

/** Text, or the fields after a press. */
export function EditCell({ fields, i, open, onOpen, onClose, show, label, tip, children }: EditCellProps) {
  if (!open)
    return (
      <span className="wtab__cell">
        <button
          type="button"
          className="wtab__text"
          data-wopen={fields.join(' ')}
          data-wrow={i}
          aria-label={label}
          data-tip={tip}
          onClick={(e: MouseEvent<HTMLButtonElement>) => {
            const el = e.currentTarget;
            onOpen((el.dataset.want as WeaponField) || fields[0]);
            delete el.dataset.want;
          }}
        >
          {show}
        </button>
      </span>
    );
  return (
    <span className="wtab__cell">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: only watches the focus leaving; the fields inside are the controls */}
      <span
        className="wtab__edit"
        onBlur={(e: FocusEvent<HTMLSpanElement>) => {
          if (!e.currentTarget.contains(e.relatedTarget) && !inList(e.relatedTarget)) onClose();
        }}
      >
        {children(open)}
      </span>
    </span>
  );
}
