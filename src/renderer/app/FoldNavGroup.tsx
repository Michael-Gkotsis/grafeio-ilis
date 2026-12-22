// A menu group that folds: a title button with the rows under it, or the folded title and the row shown now.
// Purpose: `FoldNavGroup` draws the groups «Καταστάσεις» (PA.1) and «Χαρτιά και υλικό» (Michael 22/12) in the same way:
//   open, folded, and in the narrow menu (rail).
// Does NOT: decide when to fold (navFold.ts, useNavFold.ts) or make the rows (StatusNavGroup.tsx, SideNav.tsx do).
// Owner layer: renderer/app. Why: two groups fold, so the drawing lives in one place.
// Covering test: test/pa1-menu-group.test.ts, test/menu-papers-fold.test.ts, test/shell-nav.test.ts.
import type { ReactNode } from 'react';
import { Badge } from '../ui';
import type { NavFold } from './useNavFold';

/** One row of a folding group. */
export interface FoldRow {
  key: string;
  /** The row is the page the route shows: it stays under the folded title. */
  current: boolean;
  node: (inRail: boolean) => ReactNode;
}

/** What tells one folding group from the other. */
export interface FoldGroupProps {
  /** The heading of the menu, in capitals. */
  label: string;
  /** The name as written in a sentence: the narrow menu and the tooltips. */
  name: string;
  /** Icon of the one button the folded group is in the narrow menu. */
  icon: ReactNode;
  /** Digit of the Alt shortcut that opens a screen of the group; missing = the group has none. */
  altKey?: string;
  index: number;
  inRail: boolean;
  rows: readonly FoldRow[];
  /** The sum of the numbers of the rows (0 = none is written). */
  total?: number;
  /** A request waits for an answer: the number takes the warning colour. */
  waiting?: boolean;
  fold: NavFold;
}

const shortcut = (altKey?: string) => (altKey ? ' (Alt+' + altKey + ')' : '');
const keys = (altKey?: string) => (altKey ? 'Alt+' + altKey : undefined);

/** The folded group in the rail: ONE icon button with the total as a badge; a press opens the group. */
function railRow({ name, icon, altKey, rows, total = 0, waiting, fold }: FoldGroupProps) {
  return (
    <button
      type="button"
      className="navbtn"
      aria-expanded={false}
      aria-current={rows.some((r) => r.current) ? 'page' : undefined}
      aria-keyshortcuts={keys(altKey)}
      aria-label={name + (total > 0 ? ' (' + total + ')' : '')}
      data-tip={name + (total > 0 ? ': ' + total : '') + shortcut(altKey)}
      data-tip-side="right"
      onClick={fold.toggle}
    >
      {icon}
      <span className="navbtn__lbl">{name}</span>
      {total > 0 && <Badge tone={waiting ? 'warn' : 'info'}>{total}</Badge>}
    </button>
  );
}

/**
 * The folded group: the SAME highlighted title as the open one (Michael 16/12), with ▸ and the total «(N)» like the
 * folding headings of «Αναλύσεις»; the row of the page the route shows stays under it. A press opens the group.
 */
function foldedTitle({ label, name, altKey, rows, total = 0, waiting, fold }: FoldGroupProps, headingId: string) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would bring a border and legend styling into a menu
    <div role="group" className="sidenav__grp sidenav__grp--fold" aria-labelledby={headingId}>
      <button
        type="button"
        className="sidenav__group sidenav__group--fold"
        id={headingId}
        aria-expanded={false}
        aria-keyshortcuts={keys(altKey)}
        title={name + shortcut(altKey)}
        onClick={fold.toggle}
      >
        <span aria-hidden="true">▸ </span>
        {label}
        {total > 0 && (
          <span className={waiting ? 'sidenav__count sidenav__count--warn' : 'sidenav__count'}> ({total})</span>
        )}
      </button>
      {rows.find((r) => r.current)?.node(false)}
    </div>
  );
}

/**
 * Open, the title of the group is the button `label` (like the other headings) with ▾; folded, it is the same title with
 * ▸ and the total, plus the row of the page shown now.
 * @returns null when no row is left (every screen or tab of the group is hidden)
 */
export function FoldNavGroup(props: FoldGroupProps) {
  const { label, name, altKey, index, inRail, rows, fold } = props;
  if (!rows.length) return null;
  const headingId = 'sidenav-grp-' + index;
  if (fold.folded && !inRail) return foldedTitle(props, headingId);
  if (fold.folded) return <div className="sidenav__grp sidenav__grp--fold">{railRow(props)}</div>;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would bring a border and legend styling into a menu
    <div role="group" className="sidenav__grp" aria-labelledby={headingId}>
      {inRail ? (
        // the rail hides every heading from the eye (a clipped 1 px box); a clipped BUTTON would count as cut text, so here it is a plain heading
        <div className="sidenav__group" id={headingId}>
          {label}
        </div>
      ) : (
        <button
          type="button"
          className="sidenav__group sidenav__group--fold"
          id={headingId}
          aria-expanded={true}
          aria-keyshortcuts={keys(altKey)}
          title={name + shortcut(altKey)}
          onClick={fold.toggle}
        >
          <span aria-hidden="true">▾ </span>
          {label}
        </button>
      )}
      {rows.map((r) => r.node(inRail))}
    </div>
  );
}
