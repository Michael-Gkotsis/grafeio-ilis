// The frame of the one side panel: title, «Κλείσε», body that scrolls, buttons at the foot.
//
// Purpose: `Panel`. Esc closes it; the focus moves into it when it opens.
// Does NOT: know what it shows.
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-screen.test.ts.
import { type ReactNode, useEffect, useRef } from 'react';
import { useEscape } from '../../../shared/ui';

/** Props of `Panel`. */
export interface PanelProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  foot?: ReactNode;
  /** The tabs under the title; they do not scroll with the body. */
  tabs?: ReactNode;
  /** A second class of the panel (its own width). */
  className?: string;
}

/** The panel. */
export function Panel({ title, onClose, children, foot, tabs, className }: PanelProps) {
  const close = useRef<HTMLButtonElement>(null);
  useEscape(onClose);
  useEffect(() => {
    close.current?.focus();
  }, [title]);
  return (
    <aside className={className ? 'tv__panel ' + className : 'tv__panel'} aria-label={title}>
      <div className="tv__phead">
        <h2 className="tv__ptitle">{title}</h2>
        <button type="button" ref={close} className="tv__close" onClick={onClose}>
          Κλείσε
        </button>
      </div>
      {tabs}
      <div className="tv__pbody">{children}</div>
      {foot && <div className="tv__pfoot">{foot}</div>}
    </aside>
  );
}
