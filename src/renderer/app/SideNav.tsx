// The menus: the side menu (grouped, wide or rail), the phone bottom bar and the menu button both of them use.
// Purpose: `navItem`, `SideNav` and `BottomNav` draw the entries of routes.ts with badges and shortcut hints.
// Does NOT: own the badge numbers (useShellInfo.ts), decide the route (useRouter.ts) or bind Alt+1 … Alt+0
//   (shortcuts.ts); the hint text only repeats them.
// Owner layer: renderer/app. Why: three menus shared one local function inside Shell.
// Covering test: test/screens-main.test.ts (shell snapshots), test/guide.test.ts (walks every menu entry).
import { useRef } from 'react';
import { Badge, Icon } from '../ui';
import type { NavMenu } from './navTypes';
import { FoldNavGroup } from './FoldNavGroup';
import { StatusNavGroup, statusRows, subActive } from './StatusNavGroup';
import { useNavFold, type NavFold } from './useNavFold';
import { MOBILE_MAIN, MOBILE_MORE, NAV_ALL, NAV_GROUPS, NAV_MORE, SCREENS, screenName, type NavGroup } from './routes';
import type { ScreenId } from './screenId';

export type { NavBadges, NavMenu } from './navTypes';

const inMenu = (menu: NavMenu) => (v: ScreenId) => menu.shown?.(v) ?? true;

/**
 * One side-menu button.
 * @param v - screen id
 * @param inRail - narrow menu: the label moves into a tooltip and the badge into the aria-label
 * @param menu - the current view, the badge numbers and the navigation
 */
export function navItem(v: ScreenId, inRail: boolean, menu: NavMenu) {
  const { icon } = SCREENS[v];
  const label = screenName(v);
  const n =
    v === 'guard' ? menu.badges.guard : v === 'records' ? menu.badges.requests : v === 'notes' ? menu.badges.notes : 0;
  const what = v === 'guard' ? 'κενές θέσεις αύριο' : v === 'notes' ? 'υπενθυμίσεις σημειώσεων' : 'αιτήσεις περιμένουν';
  const tip =
    v === 'guard'
      ? 'Κενές θέσεις στις υπηρεσίες αύριο'
      : v === 'notes'
        ? 'Υπενθυμίσεις σημειώσεων που έφτασαν'
        : 'Αιτήσεις που περιμένουν απάντηση';
  const ix = NAV_ALL.indexOf(v);
  const key = ix < 0 || ix > 9 ? '' : String((ix + 1) % 10);
  const kb = key ? ' (Alt+' + key + ')' : v === 'reports' ? ' (Ctrl+E)' : v === 'guide' ? ' (F1)' : '';
  return (
    <button
      key={v}
      type="button"
      className="navbtn"
      aria-current={menu.view === v ? 'page' : undefined}
      aria-label={inRail ? label + (n > 0 ? ' (' + n + ')' : '') : undefined}
      aria-keyshortcuts={key ? 'Alt+' + key : undefined}
      data-tip={inRail ? label + (n > 0 ? ': ' + n + ' ' + what : '') + kb : undefined}
      data-tip-side={inRail ? 'right' : undefined}
      title={inRail ? undefined : label + kb}
      onClick={() => menu.go(v)}
    >
      {icon}
      <span className="navbtn__lbl">{label}</span>
      {n > 0 && (
        <Badge
          tone={v === 'guard' || v === 'notes' ? 'bad' : 'warn'}
          data-tip={inRail ? undefined : tip}
          data-tip-side="left"
        >
          {n}
        </Badge>
      )}
    </button>
  );
}

interface SideNavProps {
  menu: NavMenu;
  rail: boolean;
  toggleRail: () => void;
  /** The folding groups start folded (a test seam; the shell never passes it and the fold is measured). */
  foldedAtStart?: boolean;
}

/** One headed block of the side menu. The unlabelled block (Notes) has no heading and no accessible name. */
function navGroup(g: NavGroup, index: number, inRail: boolean, menu: NavMenu, fold: (label: string) => NavFold) {
  if (g.subs)
    return <StatusNavGroup key={g.label} group={g} index={index} inRail={inRail} menu={menu} fold={fold(g.label)} />;
  if (g.fold)
    return (
      <FoldNavGroup
        key={g.label}
        label={g.label}
        name={g.fold.name}
        icon={g.fold.icon}
        index={index}
        inRail={inRail}
        rows={g.items.filter(inMenu(menu)).map((v) => ({
          key: v,
          current: menu.view === v,
          node: (rail: boolean) => navItem(v, rail, menu),
        }))}
        fold={fold(g.label)}
      />
    );
  const headingId = 'sidenav-grp-' + index;
  const items = g.items.filter(inMenu(menu));
  // a group whose screens are all hidden leaves with its heading
  if (!items.length) return null;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would bring a border and legend styling into a menu
    <div
      key={g.label || 'rest'}
      role="group"
      className={g.label ? 'sidenav__grp' : 'sidenav__grp sidenav__grp--bare'}
      aria-labelledby={g.label ? headingId : undefined}
    >
      {g.label && (
        <div className="sidenav__group" id={headingId}>
          {g.label}
        </div>
      )}
      {items.map((v) => navItem(v, inRail, menu))}
    </div>
  );
}

/**
 * The side menu: four headed groups (two of them fold), Notes, then Settings pushed down; the last button folds it (Ctrl+B).
 * @decision Michael 15/12 (mockups B1–B7): the group «Καταστάσεις» folds on a short window (`useNavFold`).
 * @decision Michael 22/12: «Χαρτιά και υλικό» folds in the same way.
 */
export function SideNav({ menu, rail, toggleRail, foldedAtStart }: SideNavProps) {
  const navRef = useRef<HTMLElement>(null);
  const here = Object.fromEntries(
    NAV_GROUPS.filter((g) => g.subs || g.fold).map((g) => [
      g.label,
      g.subs ? statusRows(g, menu).some((sub) => subActive(sub, menu)) : g.items.includes(menu.view),
    ]),
  );
  const fold = useNavFold(navRef, here, menu.view + ':' + (menu.params?.stTab ?? ''), foldedAtStart);
  return (
    <nav className="sidenav" aria-label="Κύριο μενού" ref={navRef}>
      {NAV_GROUPS.map((g, i) => navGroup(g, i, rail, menu, fold))}
      <div className="sidenav__more">{NAV_MORE.filter(inMenu(menu)).map((v) => navItem(v, rail, menu))}</div>
      <button
        type="button"
        className="navbtn sidenav__toggle"
        aria-expanded={!rail}
        aria-label={rail ? 'Άνοιγμα μενού' : undefined}
        data-tip={rail ? 'Άνοιγμα μενού (Ctrl+B)' : 'Στενό μενού, για περισσότερο χώρο (Ctrl+B)'}
        data-tip-side={rail ? 'right' : undefined}
        onClick={toggleRail}
      >
        {rail ? Icon.expand : Icon.collapse}
        <span className="navbtn__lbl">{rail ? 'Άνοιγμα' : 'Σύμπτυξη μενού'}</span>
      </button>
    </nav>
  );
}

/** Phone bottom bar: four screens and «Άλλα», which opens the sheet with the rest. */
export function BottomNav({ menu, onMore }: { menu: NavMenu; onMore: () => void }) {
  return (
    <nav className="bottomnav" aria-label="Κύριο μενού">
      {MOBILE_MAIN.filter(inMenu(menu)).map((v) => (
        <button key={v} type="button" aria-current={menu.view === v ? 'page' : undefined} onClick={() => menu.go(v)}>
          {SCREENS[v].icon}
          {screenName(v)}
          {v === 'guard' && menu.badges.guard > 0 && <span className="dot">{menu.badges.guard}</span>}
        </button>
      ))}
      <button type="button" aria-current={MOBILE_MORE.includes(menu.view) ? 'page' : undefined} onClick={onMore}>
        {Icon.more}Άλλα
      </button>
    </nav>
  );
}
