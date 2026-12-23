// The «Περισσότερα ▾» menu of a screen: the rare controls in sections, one click away.
// Purpose: `MoreMenu` is a button with a floating list of rows (a plain action, a switch, a row with its value and «›»,
//   a red row for a risky action), grouped under small titles (UX v2 rule R2: the rare controls go in one menu).
// Does NOT: run anything by itself (rows call their `onClick`), save a choice (a switch row only shows `checked`) or
//   open a second menu.
// Owner layer: renderer/shared/ui. Why: the top bar had its own menu; screens with many rare controls need the same one
//   (`TopBarMore` keeps its own markup so the bar is not touched).
// Covering test: test/ux-more-menu.test.ts.
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cx } from '../lib/cx';

/** One row. `checked` makes it a switch row; `value` is the quiet word at the right (the row then ends with «›»). */
export interface MoreRow {
  key: string;
  label: ReactNode;
  onClick: () => void;
  checked?: boolean;
  /** A choice marked with ✓ (one of a few, or on / off) instead of a switch. */
  tick?: boolean;
  value?: ReactNode;
  disabled?: boolean;
  /** Why the row is grey: shown as its tip while it is disabled. */
  why?: string;
  tip?: string;
  /** A risky action: red, and apart from the others by the section it is in. */
  danger?: boolean;
}

/** A group of rows under a small title (`title` is optional for the first one). */
export interface MoreSection {
  key: string;
  title?: string;
  rows: MoreRow[];
}

/** Props of `MoreMenu`. `resetKey` closes the menu when it changes (the screen changed under it). */
export interface MoreMenuProps {
  sections: MoreSection[];
  label?: ReactNode;
  resetKey?: string;
  className?: string;
  /** A small quiet button: the menu of one row of a list (the list has one menu per row). */
  small?: boolean;
  /** The accessible name of the button when the screen has many menus («Περισσότερα: <the row>»). */
  name?: string;
}

/** The enabled rows of the open menu, in order. */
const enabledRows = (wrap: HTMLElement | null): HTMLElement[] => [
  ...(wrap?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)') ?? []),
];

/** The row an arrow key moves to; `undefined` for any other key. */
function moveTo(key: string, all: HTMLElement[], at: number): HTMLElement | undefined {
  if (key === 'ArrowDown') return all[(at + 1) % all.length];
  if (key === 'ArrowUp') return all[(at - 1 + all.length) % all.length];
  if (key === 'Home') return all[0];
  if (key === 'End') return all[all.length - 1];
  return undefined;
}

/**
 * Esc on the button of an open menu: a menu opened with a click keeps the focus on the button, and Esc must close the
 * menu, not the page or the dialog under it. True when the key was that Esc (the event then goes no further).
 */
function escOnButton(e: KeyboardEvent, open: boolean): boolean {
  if (e.key !== 'Escape' || !open) return false;
  e.preventDefault();
  e.stopPropagation();
  return true;
}

function Row({ row, onPick }: { row: MoreRow; onPick: (r: MoreRow) => void }) {
  const isSwitch = row.checked !== undefined;
  return (
    <button
      type="button"
      {...(isSwitch || row.tick !== undefined
        ? ({ role: 'menuitemcheckbox', 'aria-checked': row.checked ?? row.tick } as const)
        : ({ role: 'menuitem' } as const))}
      tabIndex={-1}
      className={cx('more__item', row.danger && 'more__item--danger')}
      disabled={row.disabled}
      data-tip={row.disabled && row.why ? row.why : row.tip}
      data-tip-side="left"
      onClick={() => onPick(row)}
    >
      <span className="more__lbl">{row.label}</span>
      {row.tick && (
        <span className="more__tick" aria-hidden="true">
          ✓
        </span>
      )}
      {isSwitch && <span className={cx('more__switch', row.checked && 'is-on')} aria-hidden="true" />}
      {row.value !== undefined && (
        <span className="more__val">
          {row.value}
          <span aria-hidden="true"> ›</span>
        </span>
      )}
    </button>
  );
}

/**
 * While a menu is open, the page root has `data-menu`: the top bar (a stacking context, z-index 40) then rises above the
 * toasts (80), so a menu open in it draws over them (PR 2.18, Michael 10/12). A root attribute, not `.topbar:has(...)`: the
 * `:has` rule made the first paint slower on the Atom (bench:ui).
 */
export function useOpenMark(open: boolean): void {
  useEffect(() => {
    if (!open) return;
    document.documentElement.dataset.menu = '1';
    return () => {
      delete document.documentElement.dataset.menu;
    };
  }, [open]);
}

/** The button «Περισσότερα ▾» and its menu, right-aligned under the button. */
export function MoreMenu({ sections, label = 'Περισσότερα', resetKey, className, small, name }: MoreMenuProps) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  }, []);
  useEffect(() => setOpen(false), [resetKey]);
  useOpenMark(open);
  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', outside);
    return () => document.removeEventListener('mousedown', outside);
  }, [open]);

  const onButtonKey = (e: KeyboardEvent) => {
    if (escOnButton(e, open)) return close(true);
    if (e.key !== 'ArrowDown') return;
    e.preventDefault();
    setOpen(true);
    requestAnimationFrame(() => enabledRows(wrap.current)[0]?.focus());
  };
  const onMenuKey = (e: KeyboardEvent) => {
    const all = enabledRows(wrap.current);
    const next = moveTo(e.key, all, all.indexOf(document.activeElement as HTMLElement));
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    } else if (e.key === 'Tab') {
      close(true);
    } else if (next) {
      e.preventDefault();
      next.focus();
    }
  };
  const pick = (r: MoreRow) => {
    close(false);
    r.onClick();
  };

  return (
    <div className={cx('more', className)} ref={wrap}>
      <button
        ref={button}
        type="button"
        className={cx('ui-btn', small ? 'ui-btn--ghost ui-btn--sm' : 'ui-btn--outline', 'more__btn')}
        aria-label={name}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={onButtonKey}
      >
        {label}
        <span className="more__caret" aria-hidden="true">
          ▾
        </span>
      </button>
      {open && (
        <div className="more__menu" role="menu" aria-label={name ?? (typeof label === 'string' ? label : undefined)} onKeyDown={onMenuKey}>
          {sections
            .filter((s) => s.rows.length)
            .map((s) => (
              <div key={s.key} className="more__sec">
                {s.title && <div className="more__title">{s.title}</div>}
                {s.rows.map((r) => (
                  <Row key={r.key} row={r} onPick={pick} />
                ))}
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
