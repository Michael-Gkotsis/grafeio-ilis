// A button of the chart with a floating box under it: the list of columns or of rows.
//
// Purpose: `ChartPop` = the button, the box, and closing with Esc or a press outside.
// Does NOT: know what is in the box (ChartHead.tsx).
// Owner layer: renderer/pages/tableview. Why: the lists stay open while the user ticks several lines, so a `Select` or
//   a `MoreMenu` does not fit.
// Covering test: test/tableview-chart-screen.test.ts.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useOpenMark } from '../../../../shared/ui/MoreMenu';

/** Props of `ChartPop`. */
export interface ChartPopProps {
  /** What the button says. */
  label: ReactNode;
  /** The name of the box. */
  name: string;
  /** The classes of the button. */
  className: string;
  /** The box stands at the right edge of the button. */
  end?: boolean;
  /** The inside; `close` shuts the box. */
  children: (close: () => void) => ReactNode;
}

/** The button and its box. */
export function ChartPop({ label, name, className, end, children }: ChartPopProps) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useOpenMark(open);
  useEffect(() => {
    const box = wrap.current;
    if (!open || !box) return;
    // why: Esc from inside the box closes the box only, not the panel or dialog around it
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      button.current?.focus();
    };
    wrap.current?.querySelector<HTMLElement>('.tv__pop input, .tv__pop button')?.focus();
    const outside = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', outside);
    box.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', outside);
      box.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  return (
    <span className="tv__popwrap" ref={wrap}>
      <button
        type="button"
        ref={button}
        className={className}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {label}
      </button>
      {open && (
        <div className={'tv__pop' + (end ? ' tv__pop--end' : '')} role="dialog" aria-label={name}>
          {children(close)}
        </div>
      )}
    </span>
  );
}
