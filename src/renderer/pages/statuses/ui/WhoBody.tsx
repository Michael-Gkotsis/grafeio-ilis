// The body of a status page with the switch: the widget of the page, with the tiles and the cadre rows around its list.
// Purpose: `WhoBody` runs `useWho` and hands the widget its `ListExtras`: the tiles above the list of «Ισχύουν τώρα», the
//   cadre rows below it (or instead of it), a line on the other inner tabs for the cadre.
// Does NOT: decide the numbers (model/whoView.ts) or list the soldiers (the widgets do).
// Owner layer: renderer/pages/statuses. Why: @decision Michael 15/12 (PA.2): with `s` the list is what it always was.
//   Other inner tabs (changes, expired, all, «Λίστες», the Κινήσεις phases) stay soldiers-only for now.
// Covering test: test/pa2-who-screen.test.ts.
import type { ListExtras } from '../../../shared/lib/listExtras';
import { LeavesTab, RecordList } from '../../../widgets/status-lists';
import { MovesTab } from '../../../widgets/moves-list';
import { useWho, type WhoModel } from '../model/useWho';
import { CADRE_ONLY_NOW, type WhoPage } from '../model/whoView';
import { ActiveTiles } from './ActiveTiles';
import { CadreRows } from './CadreRows';

/** The extras of the widget for the open inner tab and the switch. */
function extrasOf(w: WhoModel): ListExtras | undefined {
  if (w.inner === 'lists') return undefined;
  if (w.inner === 'other')
    return w.who === 'c' ? { hideList: true, below: <p className="note stwho__only">{CADRE_ONLY_NOW}</p> } : undefined;
  return {
    top: <ActiveTiles tiles={w.tiles} kind={w.kind} onPick={w.pick} wait={!w.ready} />,
    below:
      w.who === 's' ? undefined : (
        <CadreRows rows={w.rows} kind={w.kind} band={w.who === 'all'} mark={w.mark} onPlan={w.openPlan} />
      ),
    hideList: w.who === 'c',
    kind: w.kind,
  };
}

/** The widget of the page with its extras. */
export function WhoBody({ page, atOnce }: { page: WhoPage; atOnce?: boolean }) {
  const extras = extrasOf(useWho(page, atOnce));
  if (page === 'pun') return <RecordList mode="pun" extras={extras} />;
  if (page === 'leave') return <LeavesTab extras={extras} />;
  if (page === 'kin') return <MovesTab extras={extras} />;
  return <RecordList mode="med" extras={extras} />;
}
