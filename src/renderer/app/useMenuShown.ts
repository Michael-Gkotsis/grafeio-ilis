// Which screens the menus draw: not the hidden ones, and «Ανταλλαγή» only when the office has a tree or desks.
// Purpose: `useMenuShown(settings)` returns `shown(view)` for the side menu, the phone bars and the «Άλλα» sheet.
// Does NOT: open or block a screen (useRouter.ts and useHiddenScreen.ts do) or read the org file (OrgProvider does).
// Owner layer: renderer/app. Why: kept out of Shell for its size; Office levels PR 1.3.
// Covering test: test/shown.test.ts, test/levels-screens.test.ts.
import type { Settings } from '../../core/model/settings';
import { hasDesks, hasTree } from '../../core/org';
import { isShown } from '../shared/lib/shown';
import { useOrg } from '../shared/model';
import type { ScreenId } from './screenId';

/** `shown(view)`: false for a screen hidden in «Ρυθμίσεις › Οθόνες και καρτέλες» and for «Ανταλλαγή» with no parent or children. */
export function useMenuShown(settings: Settings): (view: ScreenId) => boolean {
  const { org } = useOrg();
  return (v) => isShown(settings, v) && (v !== 'exchange' || hasTree(org) || (!!org && hasDesks(org)));
}
