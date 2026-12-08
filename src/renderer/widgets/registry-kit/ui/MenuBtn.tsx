// A button with a small menu under it (Περισσότερα ▾, Εκτύπωση ▾, the filters of the register).
// Purpose: `MenuBtn` shows a button; a press opens a `Pop` with a list of items, or with the children it is given.
// Does NOT: know what the items do (each item has its own `fn`).
// Owner layer: renderer/widgets/registry-kit. Why: ported from main (screens/assets.ts MenuBtn, #382, Michael 24/11): one main
//   button, the rest in a menu. Moved here in #383 so the pages «Όπλα» and «Οχήματα» both use it.
// Covering test: test/oplismos-redesign.test.ts.
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Pop } from '../../../features/weapon-move';
import { cx } from '../../../shared/lib/cx';
import { Button, type ButtonProps } from '../../../shared/ui';

/** One item of the menu (`sep`: a line between two groups; `on`: the chosen one). */
export interface MenuItem {
  label?: ReactNode;
  fn?: () => void;
  disabled?: boolean;
  tip?: string;
  sep?: boolean;
  on?: boolean;
}

/** Props of `MenuBtn`. */
export interface MenuBtnProps {
  label?: string;
  items?: MenuItem[];
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  tip?: string;
  /** Only the ▾ (the label is then the name for screen readers). */
  caretOnly?: boolean;
  pressed?: boolean;
  /** The sign after the label: ▾ (default) or ⋯ for a «more» menu at the end of a row (main #531). */
  glyph?: string;
  /** Own content of the window instead of the list of items. */
  children?: ReactNode;
}

/** The button and its menu. */
export function MenuBtn({
  label,
  items,
  variant = 'outline',
  size,
  tip,
  caretOnly,
  pressed,
  glyph = '▾',
  children,
}: MenuBtnProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <span ref={ref} className="op__menu">
        <Button
          variant={variant}
          size={size}
          aria-haspopup="true"
          aria-expanded={open}
          aria-pressed={pressed}
          data-tip={tip}
          aria-label={caretOnly ? label : undefined}
          onClick={() => setOpen((o) => !o)}
        >
          {caretOnly ? '' : label + ' '}
          {glyph}
        </Button>
      </span>
      {open && (
        <Pop anchor={ref} onClose={close} label={label || 'Μενού'}>
          {children || (
            <ul className="wmenu">
              {(items || []).map((it, i) =>
                it.sep ? (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a menu has no ids; the position is the identity
                  <li key={i} className="op__sep" aria-hidden="true" />
                ) : (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a menu has no ids; the position is the identity
                  <li key={i}>
                    <button
                      type="button"
                      className={cx('wmenu__item', it.on && 'is-on')}
                      disabled={it.disabled}
                      data-tip={it.tip}
                      onClick={() => {
                        close();
                        it.fn?.();
                      }}
                    >
                      {it.label}
                    </button>
                  </li>
                ),
              )}
            </ul>
          )}
        </Pop>
      )}
    </>
  );
}
