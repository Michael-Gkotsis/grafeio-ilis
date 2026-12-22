// The list of ready views under the title: search, the views, keyboard.
//
// Purpose: `ViewSwitch`.
// Does NOT: keep the open view (the route does) or make or rename views (later step).
// Owner layer: renderer/pages/tableview.
// Why: arrows move between the search field and the rows, Enter opens, Esc closes and gives the focus back.
// Covering test: test/tableview-screen.test.ts.
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { readyViews, type ReadyView } from '../../../../core/tableview';
import { matches, useEscape } from '../../../shared/ui';
import { viewShape } from '../model/views';

/** Props of `ViewSwitch`. */
export interface ViewSwitchProps {
  view: ReadyView;
  hasOffices: boolean;
  onPick: (id: string) => void;
  onClose: () => void;
}

/** The popup. */
export function ViewSwitch({ view, hasOffices, onPick, onClose }: ViewSwitchProps) {
  const [q, setQ] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const all = readyViews(hasOffices);
  const list = all.filter((v) => matches(v.name, q));
  useEscape(onClose);
  useEffect(() => {
    box.current?.querySelector('input')?.focus();
    const outside = (e: MouseEvent) => {
      const target = e.target as Element;
      if (!box.current?.contains(target) && !target.closest('.tv__view')) onClose();
    };
    document.addEventListener('mousedown', outside);
    return () => document.removeEventListener('mousedown', outside);
  }, []);
  const keys = (e: KeyboardEvent) => {
    const items = [...(box.current?.querySelectorAll<HTMLElement>('input, .tv__item') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      items[(at + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus();
    } else if (e.key === 'Enter' && at === 0 && list.length) {
      e.preventDefault();
      onPick(list[0].id);
    }
  };
  return (
    <div className="tv__switch" role="dialog" aria-label="Προβολές" ref={box} onKeyDown={keys}>
      <input
        className="ui-input tv__find"
        type="search"
        aria-label="Βρες προβολή"
        placeholder="Βρες προβολή…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <h2 className="tv__group">Έτοιμες</h2>
      <ul className="tv__list">
        {list.map((v) => (
          <li key={v.id}>
            <button
              type="button"
              className={'tv__item' + (v.id === view.id ? ' tv__item--on' : '')}
              aria-current={v.id === view.id || undefined}
              onClick={() => onPick(v.id)}
            >
              <span className="tv__item-name">{v.name}</span>
              {v.id === all[0].id && <span className="tv__item-first">ανοίγει πρώτη</span>}
              <span className="tv__item-shape">{viewShape(v.def, v.id)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
