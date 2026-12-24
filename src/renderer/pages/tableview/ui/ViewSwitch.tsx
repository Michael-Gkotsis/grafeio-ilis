// The list of views under the title: search, own, other offices, the actions of a row and «+ Νέα προβολή».
//
// Purpose: `ViewSwitch`.
// Does NOT: keep the open view (the route does) or ask before a delete or for a name (ui/ViewDialogs.tsx).
// Owner layer: renderer/pages/tableview.
// Why: arrows move between the search field and the rows, Enter opens, Tab reaches the actions of the row with focus, Esc
//   closes and gives the focus back.
// Covering test: test/tableview-screen.test.ts, test/tableview-views-screen.test.ts.
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { Button, matches, useEscape } from '../../../shared/ui';
import type { PageView, Section } from '../model/savedViews';
import { useOfficeWords } from '../model/officeWords';
import { viewShape } from '../model/views';
import { useScope } from '../../../shared/model';

/** What a row or the foot of the switch asks for. */
export type ViewAct = 'copy' | 'rename' | 'first' | 'delete' | 'new';

/** Props of `ViewSwitch`. */
export interface ViewSwitchProps {
  list: PageView[];
  /** The id of the open view. */
  open: string;
  /** The id of the view that opens first. */
  first: string;
  onPick: (id: string) => void;
  onAct: (act: ViewAct, view?: PageView) => void;
  onClose: () => void;
}

const TITLES: [Section, string][] = [
  ['own', 'Οι δικές μου'],
  ['other', 'Από άλλα γραφεία'],
  ['copy', 'Από το γραφείο που βλέπεις'],
];

interface RowProps {
  view: PageView;
  on: boolean;
  first: boolean;
  onPick: (id: string) => void;
  onAct: ViewSwitchProps['onAct'];
}

function Row({ view, on, first, onPick, onAct }: RowProps) {
  const office = useOfficeWords();
  const act = (a: ViewAct, label: string, danger = false) => (
    <button type="button" className={'tv__act' + (danger ? ' tv__act--bad' : '')} onClick={() => onAct(a, view)}>
      {label}
    </button>
  );
  return (
    <li className={'tv__row' + (on ? ' tv__row--on' : '') + (view.readable ? '' : ' tv__row--off')}>
      <button
        type="button"
        className={'tv__item' + (on ? ' tv__item--on' : '')}
        aria-current={on || undefined}
        aria-disabled={view.readable ? undefined : true}
        onClick={() => view.readable && onPick(view.id)}
      >
        <span className="tv__item-name">{view.name}</span>
        {view.note && <span className="tv__item-note">{view.note}</span>}
        {first && <span className="tv__item-first">ανοίγει πρώτη</span>}
        <span className="tv__item-shape">
          {view.readable ? viewShape(view.def, view.every, office) : 'Θέλει νεότερη έκδοση'}
        </span>
      </button>
      <span className="tv__acts">
        {view.readable && act('copy', 'Αντίγραφο')}
        {view.readable && view.canChange && act('rename', 'Μετονομασία')}
        {view.readable && !first && view.section !== 'copy' && act('first', 'Άνοιγε πρώτη')}
        {view.canChange && act('delete', 'Διαγραφή', true)}
      </span>
    </li>
  );
}

/** The popup. */
export function ViewSwitch({ list, open, first, onPick, onAct, onClose }: ViewSwitchProps) {
  // one office below looked at is read only: there is nothing to make there
  const { office } = useScope();
  const [q, setQ] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const found = list.filter((v) => matches(v.name, q));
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
    const row = (document.activeElement as HTMLElement | null)?.closest('.tv__row');
    const at = items.indexOf(row?.querySelector<HTMLElement>('.tv__item') ?? (document.activeElement as HTMLElement));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      items[(at + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus();
    } else if (e.key === 'Enter' && document.activeElement === items[0]) {
      e.preventDefault();
      const top = found.find((v) => v.readable);
      if (top) onPick(top.id);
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
      <div className="tv__views">
        {TITLES.map(([section, title]) => {
          const rows = found.filter((v) => v.section === section);
          if (!rows.length) return null;
          return (
            <section key={section}>
              <h2 className="tv__group">{title}</h2>
              <ul className="tv__list">
                {rows.map((v) => (
                  <Row key={v.id} view={v} on={v.id === open} first={v.id === first} onPick={onPick} onAct={onAct} />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {!office && (
        <div className="tv__switch-foot">
          <Button onClick={() => onAct('new')}>+ Νέα προβολή</Button>
        </div>
      )}
    </div>
  );
}
