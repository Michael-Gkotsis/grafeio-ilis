// The small menu under a column heading or a row name.
//
// Purpose: `HeadMenu`: groups of rows, arrows, Home/End, Esc, a press outside, and a place inside the window.
// Does NOT: know what a row does (it calls `run`).
// Owner layer: renderer/pages/tableview.
// Why: a fixed box, so the scroll of the table does not cut it; it follows its heading when the column moves and
//   closes when the table scrolls.
// Covering test: test/tableview-headmenu.test.ts.
import { Fragment, type KeyboardEvent, useEffect, useLayoutEffect, useRef } from 'react';
import { useEscape } from '../../../shared/ui';
import type { MenuRow } from '../model/useHeadMenu';
import { ColPicker } from './own/ColPicker';
import type { FormulaTerm } from './own/terms';

/** Space kept between the menu and the edge of the window, px. */
const EDGE = 8;
const GAP = 4;

/** Props of `HeadMenu`. */
export interface HeadMenuProps {
  label: string;
  groups: MenuRow[][];
  /** The heading it belongs to, looked for again after each draw. */
  anchor: () => HTMLElement | undefined;
  /** Changes when the table is drawn again. */
  drawn: unknown;
  onClose: () => void;
  /** «Άλλη στήλη…»: the search list, under its group of rows. */
  picker?: { terms: FormulaTerm[]; onPick: (id: string) => void } | null;
}

/** Brings a heading that moved out of sight back inside the box, between the name column and «+ Στήλη». */
function follow(box: HTMLElement, el: HTMLElement) {
  const cell = el.closest('th') ?? el;
  const view = box.getBoundingClientRect();
  const r = cell.getBoundingClientRect();
  if (el.dataset.head === undefined || cell.classList.contains('tv__rh')) return;
  const left = view.left + (box.querySelector('.tv__rh')?.getBoundingClientRect().width ?? 0);
  const right = view.right - (box.querySelector('.tv__plus')?.getBoundingClientRect().width ?? 0);
  if (r.left < left) box.scrollLeft -= left - r.left;
  else if (r.right > right) box.scrollLeft += Math.min(r.right - right, r.left - left);
}

/** Puts the menu under the heading, or over it, never outside the window. */
function place(menu: HTMLElement, a: DOMRect) {
  const { offsetWidth: w, offsetHeight: h } = menu;
  // why body: `scrollbar-gutter: stable` keeps a strip at the right that the window width still counts
  const wide = document.body.clientWidth || window.innerWidth;
  const x = Math.max(EDGE, Math.min(a.left, wide - w - EDGE));
  const under = a.bottom + GAP;
  const y = under + h <= window.innerHeight - EDGE ? under : Math.max(EDGE, Math.min(a.top - GAP - h, under));
  menu.style.setProperty('--tv-mx', x + 'px');
  menu.style.setProperty('--tv-my', y + 'px');
}

const itemsOf = (menu: HTMLElement | null) => [...(menu?.querySelectorAll<HTMLButtonElement>('button') ?? [])];

function nextItem(key: string, all: HTMLElement[], at: number): HTMLElement | undefined {
  if (key === 'ArrowDown') return all[(at + 1) % all.length];
  if (key === 'ArrowUp') return all[(at - 1 + all.length) % all.length];
  if (key === 'Home') return all[0];
  return key === 'End' ? all[all.length - 1] : undefined;
}

/** Closes on a press outside and on a scroll of the table or the page. */
function useLeave(p: HeadMenuProps, menu: React.RefObject<HTMLDivElement>, scrolled: () => boolean) {
  const last = useRef(p);
  last.current = p;
  useEffect(() => {
    const outside = (e: MouseEvent) => {
      const t = e.target as Node;
      // a press on its own heading is left to the heading, which closes it
      if (menu.current?.contains(t) || last.current.anchor()?.contains(t)) return;
      last.current.onClose();
      // why the timer: the pressed control takes the focus first; a press on plain page leaves it on the body
      setTimeout(() => document.activeElement === document.body && last.current.anchor()?.focus(), 0);
    };
    const moved = (e: Event) => {
      if (menu.current?.contains(e.target as Node) || !scrolled()) return;
      last.current.onClose();
      last.current.anchor()?.focus({ preventScroll: true });
    };
    const resized = () => last.current.onClose();
    document.addEventListener('mousedown', outside);
    document.addEventListener('scroll', moved, true);
    window.addEventListener('resize', resized);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('scroll', moved, true);
      window.removeEventListener('resize', resized);
    };
  }, []);
}

/** A row with a tick is a tick box of the menu. */
const roleOf = (row: MenuRow) =>
  row.check === undefined ? { role: 'menuitem' } : { role: 'menuitemcheckbox', 'aria-checked': row.check };

/** The menu. */
export function HeadMenu(p: HeadMenuProps) {
  const menu = useRef<HTMLDivElement>(null);
  const seen = useRef({ box: null as HTMLElement | null, left: 0, top: 0, page: 0 });
  const scrolled = () => {
    const s = seen.current;
    return window.scrollY !== s.page || (!!s.box && (s.box.scrollLeft !== s.left || s.box.scrollTop !== s.top));
  };
  useLayoutEffect(() => {
    const el = p.anchor();
    if (!el || !menu.current) return;
    const box = el.closest<HTMLElement>('.tv__box');
    if (box) follow(box, el);
    seen.current = { box, left: box?.scrollLeft ?? 0, top: box?.scrollTop ?? 0, page: window.scrollY };
    place(menu.current, el.getBoundingClientRect());
  }, [p.drawn, p.groups.flat().length, !!p.picker]);
  useEffect(() => itemsOf(menu.current)[0]?.focus({ preventScroll: true }), []);
  const back = () => {
    p.onClose();
    p.anchor()?.focus({ preventScroll: true });
  };
  useEscape(back);
  useLeave(p, menu, scrolled);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Tab') return back();
    // in the search field Home and End move the text cursor
    if (e.target instanceof HTMLInputElement && (e.key === 'Home' || e.key === 'End')) return;
    const all = itemsOf(menu.current);
    const next = nextItem(e.key, all, all.indexOf(document.activeElement as HTMLButtonElement));
    if (!next) return;
    e.preventDefault();
    next.focus();
  };
  const run = (row: MenuRow) => {
    if (row.off) return;
    if (!row.stay) back();
    row.run();
  };
  return (
    <div className="tv__menu" role="menu" aria-label={p.label} ref={menu} onKeyDown={onKeyDown}>
      {p.groups.map((g) => (
        <Fragment key={g[0].id}>
          {/* biome-ignore lint/a11y/useSemanticElements: a group inside a menu; a fieldset is for form fields */}
          <div className="tv__mgroup" role="group" aria-label={g[0].head}>
            {g[0].head && (
              <div className="tv__mhead" aria-hidden="true">
                {g[0].head}
              </div>
            )}
            {g.map((row) => (
              <button
                key={row.id}
                type="button"
                {...roleOf(row)}
                aria-disabled={row.off ? true : undefined}
                data-tip={row.note ? undefined : row.off}
                tabIndex={-1}
                className={'tv__mi' + (row.note ? ' tv__mi--noted' : '')}
                onClick={() => run(row)}
              >
                <span className="tv__mtext">
                  {row.label}
                  {row.note && <span className="tv__mnote">{row.note}</span>}
                </span>
                {row.check && <span className="tv__mcheck" aria-hidden="true" />}
              </button>
            ))}
          </div>
          {/* why: the search opens where «Άλλη στήλη…» was pressed, not at the end of a long menu */}
          {p.picker && g.some((row) => row.id === 'of:col') && (
            <div className="tv__mgroup">
              <ColPicker terms={p.picker.terms} onPick={p.picker.onPick} />
            </div>
          )}
        </Fragment>
      ))}
    </div>
  );
}
