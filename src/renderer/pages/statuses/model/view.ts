// What the «Καταστάσεις» hub counts and which tab is open.
// Purpose: `statusCounts` (the numbers on the five tabs), `statusTabItems` (tab values and labels) and `statusTab`
//   (the `stTab` route param, with the default).
// Does NOT: draw anything, read the store or the route (ui/StatusesPage.tsx does), or decide what a tab lists (the
//   widgets do).
// Owner layer: renderer/pages/statuses. Why: the five numbers moved here from `HkaiScreen`, which showed them on its
//   tabs until U5; keeping them pure makes them testable without rendering.
// Covering test: test/statuses-page.test.ts.
import type { AppState, Person } from '../../../../shared/domain';
import { TYPES } from '../../../../shared/domain';
import { awayNow } from '../../../../shared/rules';
import { reqWaiting } from '../../../shared/lib/reqWaiting';
import { moveItems } from '../../../widgets/moves-list';
import { recordCounts } from '../../../widgets/status-lists';
import { pageItems, tilesOf, type WhoPage } from './whoView';

/** The tabs of the hub, in display order. `med` is the default and the one the menu opens. */
export const STATUS_TABS = ['med', 'pun', 'leave', 'req', 'kin'] as const;

/** Value of the `stTab` route param. */
export type StatusTab = (typeof STATUS_TABS)[number];

/** The number on each tab; 0 means no number is shown. */
export type StatusCounts = Record<StatusTab, number>;

/**
 * The tab named by the `stTab` route param.
 * @param param - raw route param (any value, also `undefined`)
 * @returns the tab, `'med'` for a missing or unknown value
 */
export const statusTab = (param: unknown): StatusTab => STATUS_TABS.find((tab) => tab === param) ?? 'med';

/**
 * The numbers on the five tabs.
 * @param state - app state
 * @param pm - people by id (`personMap`); statuses of people who are not in it are not counted
 * @param today - ISODate, app time
 * @param now - minutes since midnight, app time
 * @returns `med` / `pun` = medical records / penalties in force now of men in the strength (as the tab and the tiles);
 *   `leave` = people away on leave now, not those who leave in the next days (so it agrees with «Απόντες»);
 *   `req` = requests waiting for an answer from an active person; `kin` = every row of «Κινήσεις» (now, later and
 *   ended, as the mock of PR 2.32 shows)
 * @decision Michael 18/10: the same count rules the ΗΚΑΙ tabs had.
 */
export function statusCounts(state: AppState, pm: Map<number, Person>, today: string, now: number): StatusCounts {
  const { nMed, nPun } = recordCounts(state, pm, today, now, false);
  return {
    med: nMed,
    pun: nPun,
    leave: state.statuses.filter(
      (s) => TYPES[s.type].cat === 'abs' && s.from <= today && awayNow(s, today, now) && pm.has(s.pid),
    ).length,
    req: reqWaiting(state.requests).filter((r) => pm.get(r.pid)?.active).length,
    kin: moveItems(state, today).length,
  };
}

/**
 * The title of the page for each kind (PA.1): on a desktop the menu row names the page, so the header says «Ιατρικά», not
 * «Καταστάσεις». The phone keeps «Καταστάσεις» and its tab row.
 */
export const STATUS_TITLE: Record<StatusTab, string> = {
  med: 'Ιατρικά',
  pun: 'Ποινές',
  leave: 'Άδειες',
  req: 'Αιτήσεις',
  kin: 'Κινήσεις',
};

const withCount = (label: string, count: number) => (count ? label + ' (' + count + ')' : label);

/**
 * Tab values and labels with their counts: «Ιατρικά», «Ποινές (N)», «Άδειες (N)», «Αιτήσεις (N)», «Κινήσεις (N)» (a zero shows no number).
 * @param counts - from {@link statusCounts}
 */
export const statusTabItems = (counts: StatusCounts): { value: StatusTab; label: string }[] => [
  { value: 'med', label: withCount('Ιατρικά', counts.med) },
  { value: 'pun', label: withCount('Ποινές', counts.pun) },
  { value: 'leave', label: withCount('Άδειες', counts.leave) },
  { value: 'req', label: withCount('Αιτήσεις', counts.req) },
  { value: 'kin', label: withCount('Κινήσεις', counts.kin) },
];

/** The phone's line under «Καταστάσεις»: it names only the open pages («Κινήσεις» was never named). */
export function phoneSub(open: StatusTab[]): string {
  const words = (['med', 'pun', 'leave', 'req'] as const)
    .filter((t) => open.includes(t))
    .map((t) => STATUS_TITLE[t].toLowerCase());
  const list = words.length < 2 ? (words[0] ?? 'κινήσεις') : words.slice(0, -1).join(', ') + ' και ' + words.at(-1);
  return list.charAt(0).toUpperCase() + list.slice(1) + ' όλων, σε ένα μέρος';
}

/** The numbers of the menu rows with only the cadre open: the «Όλα» tile of each page. They have no requests. */
export function cadreCounts(state: AppState, today: string, now: number): StatusCounts {
  const n = (page: WhoPage) => tilesOf(pageItems(state, new Map(), page, today, now), 'c', today)[0].n;
  return { med: n('med'), pun: n('pun'), leave: n('leave'), req: 0, kin: n('kin') };
}
