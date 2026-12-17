// Who sees a kept analysis, and what this desk may do with it (L3.9): the shown list, the small mark and the share choices.
//
// Purpose: pure `keptMark` («από το 2ο Γραφείο» / «από <γραφείο>») and the hook `useKeptView` = the list `shownKept` of the screen, the
//   desk of this PC, `can(a)` and the choices of «Ποιος τη βλέπει».
// Does NOT: run a command (useKept.ts) or draw (ui/).
// Owner layer: renderer/pages/analyses. Why: a company alone (no desks, no offices below) gets the same list as before, no mark and
//   no choice. In the copy of another office (`office`) and in «Όλη η Μονάδα» the list is whole and read only.
// Covering test: test/levels-share-analyses-ui.test.ts.
import { canChange, deskOf, shareChoices, shownKept, type ShareChoice } from '../../../../core/analytics/share';
import type { SavedAnalysis } from '../../../../core/analytics/types';
import { desksOf, hasDesks, MAIN_DESK, parentAcc, selfDesk, type OrgFile, type Tiered } from '../../../../core/org';
import { useOrg, useScope, useStore } from '../../../shared/model';

/** The small mark of an entry this desk may not change: where it came from; '' for an own one. */
export function keptMark(
  a: SavedAnalysis,
  desk: string,
  names: Readonly<Record<string, string>>,
  parent?: Tiered,
): string {
  if (a.from) return 'από ' + (a.from.name || parentAcc(parent));
  const d = deskOf(a);
  return d === desk ? '' : 'από το ' + (names[d] || d);
}

/** What `useKeptView()` gives. */
export interface KeptView {
  list: SavedAnalysis[];
  desk: string;
  /** This desk may change the entry (an entry of a copy is never changed). */
  can: (a: SavedAnalysis) => boolean;
  /** The mark under the name of an entry, '' for none. */
  mark: (a: SavedAnalysis) => string;
  /** The modes the dialog offers; [] = no choice on the screen. */
  choices: ShareChoice[];
}

const deskNames = (org: OrgFile | null): Record<string, string> =>
  org ? Object.fromEntries(desksOf(org).map((d) => [d.id, d.name])) : {};

/** The kept analyses the screen shows and the rules of this desk. */
export function useKeptView(): KeptView {
  const { state } = useStore();
  const { org } = useOrg();
  const { office, all } = useScope();
  const own = !office && !all;
  const desk = org ? selfDesk(org) : MAIN_DESK;
  const names = deskNames(org);
  const list = own ? shownKept(state.analyses ?? [], desk, true) : (state.analyses ?? []);
  return {
    list,
    desk,
    can: (a) => own && canChange(a, desk),
    mark: (a) => (own ? keptMark(a, desk, names, org?.parent) : ''),
    choices: own ? shareChoices(!!org && hasDesks(org), !!org && org.children.length > 0) : [],
  };
}
