// The menu group «Καταστάσεις»: a row for each kind of status (PA.1).
// Purpose: `statusRows` (the rows the menu draws, after the hidden screens and tabs), `subActive` (which row is the route)
//   and `StatusNavGroup` (the rows and their total, drawn by FoldNavGroup.tsx).
// Does NOT: draw the folding itself (FoldNavGroup.tsx), own the numbers (useShellInfo.ts) or draw the other groups
//   (SideNav.tsx). The phone menu does not use it: there `records` stays ONE item of «Άλλα».
// Owner layer: renderer/app. Why: SideNav.tsx stays under the file-size limit and this part has its own rules.
// Covering test: test/pa1-menu-group.test.ts, test/shell-nav.test.ts.
import { Badge, Icon } from '../ui';
import { FoldNavGroup } from './FoldNavGroup';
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

/** The group «Καταστάσεις» (ΚΑΤΑΣΤΑΣΕΙΣ in the menu): its rows and the total of their numbers. */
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
  return (
    <FoldNavGroup
      label={group.label}
      name="Καταστάσεις"
      icon={Icon.med}
      altKey={GROUP_KEY}
      index={index}
      inRail={inRail}
      rows={rows.map((sub) => ({
        key: sub.key,
        current: subActive(sub, menu),
        node: (rail: boolean) => subRow(sub, rail, menu),
      }))}
      total={foldTotal(
        menu.badges.kinds,
        rows.map((r) => r.key),
      )}
      waiting={(menu.badges.kinds?.req ?? 0) > 0}
      fold={fold}
    />
  );
}
