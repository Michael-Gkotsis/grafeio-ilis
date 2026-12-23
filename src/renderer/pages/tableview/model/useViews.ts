// The saved views of the page: what there is, and the commands on them.
//
// Purpose: `useViews(hasOffices)` = the list, the sharing choices, `run` (a view command on the OWN office, also while
//   another office is shown) and the view that opens first on this PC.
// Does NOT: keep the open view (the route does) or draw.
// Owner layer: renderer/pages/tableview.
// Why: while another office is shown the store is read only, so the command goes through `api.viewCmd` and its answer is
//   kept in the scope until the own store is read again.
// Covering test: test/tableview-views-screen.test.ts.
import { useMemo } from 'react';
import { shareChoices } from '../../../../core/tableview/viewShare';
import type { ViewCmd } from '../../../../core/commands/viewCmds';
import { desksOf, hasDesks, selfDesk } from '../../../../core/org';
import { tierRow } from '../../../../core/org/tiers';
import type { SavedView } from '../../../../core/tableview/savedView';
import { usePrefs } from '../../../shared/lib/prefs';
import { useOrg, useScope, useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { listViews } from './savedViews';
import { shownViews } from './shownViews';

const NONE: SavedView[] = [];

/** The views and what can be done with them. */
export function useViews(hasOffices: boolean) {
  const { state, run } = useStore();
  const { org } = useOrg();
  const { own, office, views: fresh, noteViews } = useScope();
  const { prefs, set } = usePrefs();
  const toast = useToast();
  const desk = org ? selfDesk(org) : 'main';
  const deskNames = useMemo(() => Object.fromEntries((org ? desksOf(org) : []).map((d) => [d.id, d.name])), [org]);
  const mine = (own ? (fresh ?? own.state.tableViews) : state.tableViews) ?? NONE;
  const copy = (office && state.tableViews) || NONE;
  const all = org ? tierRow(org.self).all : undefined;
  const every = useMemo(
    () => listViews({ own: mine, copy, desk, deskNames, hasOffices, all }),
    [mine, copy, desk, deskNames, hasOffices, all],
  );
  const list = useMemo(() => shownViews(every, state), [every, state]);
  /** The own views after the command, or null when it was refused (a toast says why). */
  const send = async (cmd: ViewCmd): Promise<SavedView[] | null> => {
    if (!own) {
      const next = await run(cmd, false);
      return next && (next.tableViews ?? NONE);
    }
    const r = await window.api.viewCmd(cmd);
    if (!r.ok) {
      toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
      return null;
    }
    noteViews?.(r.views);
    return r.views;
  };
  return {
    list,
    /** Also the views of closed functions: the list of «Σήμερα» keeps them. */
    every,
    /** The own stored views, for the name rule. */
    mine,
    /** True while another office is shown: no «Αναίρεση» there. */
    away: !!own,
    desk,
    choices: shareChoices(!!org && hasDesks(org), (org?.children.length ?? 0) > 0),
    send,
    tvFirst: prefs.tvFirst,
    setFirst: (id: string) => set('tvFirst', id),
    /** How the views that cannot be changed open on this PC. */
    tvLook: prefs.tvLook,
    setLook: (next: NonNullable<typeof prefs.tvLook>) => set('tvLook', next),
  };
}

/** What `useViews` returns. */
export type Views = ReturnType<typeof useViews>;
