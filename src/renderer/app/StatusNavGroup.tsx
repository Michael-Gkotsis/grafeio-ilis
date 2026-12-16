// The menu group «Καταστάσεις»: a title button that folds, a row for each kind of status, or one folded row (PA.1).
// Purpose: `statusRows` (the rows the menu draws, after the hidden screens and tabs), `subActive` (which row is the route)
//   and `StatusNavGroup` (the open group, or the folded title with the total and the row shown now).
// Does NOT: decide when to fold (navFold.ts, useNavFold.ts), own the numbers (useShellInfo.ts) or draw the other groups
//   (SideNav.tsx). The phone menu does not use it: there `records` stays ONE item of «Άλλα».
// Owner layer: renderer/app. Why: SideNav.tsx stays under the file-size limit and this part has its own rules.
// Covering test: test/pa1-menu-group.test.ts, test/shell-nav.test.ts.
import { Badge, Icon } from '../ui';
import { foldTotal } from './navFold';
import type { NavFold } from './useNavFold';
import type { NavMenu } from './navTypes';
import type { NavGroup, NavSub } from './routes';

/** Alt+6 opens `records`: the hint is on the title of the group, which stands for that screen. */
const GROUP_KEY = '6';

/**
 * The rows of the group that are shown: a hidden screen hides its rows, a hidden tab (Ρυθμίσεις › Οθόνες και καρτέλες)
 * hides its row.
 */
export function statusRows(group: NavGroup, menu: NavMenu): readonly NavSub[] {
  return (group.subs ?? []).filter(
    (sub) =>
      (menu.shown?.(sub.screen) ?? true) && (!sub.param || (menu.shownTab?.(sub.screen, sub.param.value) ?? true)),
  );
}

/** The row is the page the route shows (a `records` route with no `stTab` is the first row). */
export function subActive(sub: NavSub, menu: NavMenu): boolean {
  if (menu.view !== sub.screen) return false;
  if (!sub.param) return true;
  const { name, value, fallback } = sub.param;
  return (menu.params?.[name] ?? fallback) === value;
}

const tone = (sub: NavSub) => (sub.key === 'req' ? 'warn' : 'info');

/** One row of the open group. */
function subRow(sub: NavSub, inRail: boolean, menu: NavMenu) {
  const n = menu.badges.kinds?.[sub.key] ?? (sub.key === 'req' ? menu.badges.requests : 0);
  const active = subActive(sub, menu);
  return (
    <button
      key={sub.key}
      type="button"
      className="navbtn"
      aria-current={active ? 'page' : undefined}
      aria-label={inRail ? sub.label + (n > 0 ? ' (' + n + ')' : '') : undefined}
      data-tip={inRail ? sub.label + (n > 0 ? ': ' + n : '') : undefined}
      data-tip-side={inRail ? 'right' : undefined}
      title={inRail ? undefined : sub.label}
      onClick={() => menu.go(sub.screen, sub.param ? { [sub.param.name]: sub.param.value } : undefined)}
    >
      {sub.icon}
      <span className="navbtn__lbl">{sub.label}</span>
      {n > 0 && <Badge tone={tone(sub)}>{n}</Badge>}
    </button>
  );
}

/** The folded group in the rail: ONE icon button with the total as a badge; a press opens the group. */
function railRow(total: number, waiting: boolean, fold: NavFold, here: boolean) {
  return (
    <button
      type="button"
      className="navbtn"
      aria-expanded={false}
      aria-current={here ? 'page' : undefined}
      aria-keyshortcuts={'Alt+' + GROUP_KEY}
      aria-label={'Καταστάσεις' + (total > 0 ? ' (' + total + ')' : '')}
      data-tip={'Καταστάσεις' + (total > 0 ? ': ' + total : '') + ' (Alt+' + GROUP_KEY + ')'}
      data-tip-side="right"
      onClick={fold.toggle}
    >
      {Icon.med}
      <span className="navbtn__lbl">Καταστάσεις</span>
      {total > 0 && <Badge tone={waiting ? 'warn' : 'info'}>{total}</Badge>}
    </button>
  );
}

/**
 * The folded group: the SAME highlighted title as the open one (Michael 16/12), with ▸ and the total «(N)» like the
 * folding headings of «Αναλύσεις»; the row of the page the route shows stays under it. A press opens the group.
 */
function foldedTitle(group: NavGroup, rows: readonly NavSub[], menu: NavMenu, fold: NavFold, headingId: string) {
  const total = foldTotal(
    menu.badges.kinds,
    rows.map((r) => r.key),
  );
  const waiting = (menu.badges.kinds?.req ?? 0) > 0;
  const current = rows.find((sub) => subActive(sub, menu));
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would bring a border and legend styling into a menu
    <div role="group" className="sidenav__grp sidenav__grp--fold" aria-labelledby={headingId}>
      <button
        type="button"
        className="sidenav__group sidenav__group--fold"
        id={headingId}
        aria-expanded={false}
        aria-keyshortcuts={'Alt+' + GROUP_KEY}
        title={'Καταστάσεις (Alt+' + GROUP_KEY + ')'}
        onClick={fold.toggle}
      >
        <span aria-hidden="true">▸ </span>
        {group.label}
        {total > 0 && (
          <span className={waiting ? 'sidenav__count sidenav__count--warn' : 'sidenav__count'}> ({total})</span>
        )}
      </button>
      {current && subRow(current, false, menu)}
    </div>
  );
}

/**
 * The group «Καταστάσεις». Open, its title is the button `label` (ΚΑΤΑΣΤΑΣΕΙΣ, like the other headings) with ▾; folded,
 * it is the same title with ▸ and the total, plus the row of the page shown now.
 * @returns null when no row is left (every tab and screen of the group is hidden)
 */
export function StatusNavGroup({
  group,
  index,
  inRail,
  menu,
  fold,
}: {
  group: NavGroup;
  index: number;
  inRail: boolean;
  menu: NavMenu;
  fold: NavFold;
}) {
  const rows = statusRows(group, menu);
  if (!rows.length) return null;
  const here = rows.some((sub) => subActive(sub, menu));
  const headingId = 'sidenav-grp-' + index;
  if (fold.folded && !inRail) return foldedTitle(group, rows, menu, fold, headingId);
  if (fold.folded) {
    const total = foldTotal(
      menu.badges.kinds,
      rows.map((r) => r.key),
    );
    const waiting = (menu.badges.kinds?.req ?? 0) > 0;
    return <div className="sidenav__grp sidenav__grp--fold">{railRow(total, waiting, fold, here)}</div>;
  }
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would bring a border and legend styling into a menu
    <div role="group" className="sidenav__grp" aria-labelledby={headingId}>
      {inRail ? (
        // the rail hides every heading from the eye (a clipped 1 px box); a clipped BUTTON would count as cut text, so here it is a plain heading
        <div className="sidenav__group" id={headingId}>
          {group.label}
        </div>
      ) : (
        <button
          type="button"
          className="sidenav__group sidenav__group--fold"
          id={headingId}
          aria-expanded={true}
          aria-keyshortcuts={'Alt+' + GROUP_KEY}
          title={'Καταστάσεις (Alt+' + GROUP_KEY + ')'}
          onClick={fold.toggle}
        >
          <span aria-hidden="true">▾ </span>
          {group.label}
        </button>
      )}
      {rows.map((sub) => subRow(sub, inRail, menu))}
    </div>
  );
}
