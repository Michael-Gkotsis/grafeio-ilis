// Pure rules of the «Στελέχη» screen: status per member, counts per filter, filtered rows, the header subtitle, the
// date label, the export toast and the new order after a move.
// Purpose: `cadreStatusMap`, `countsPerFilter`, `filterRows`, `cadreSub`, `dateLabel`, `activeParts`,
//   `exportToastText`, `reorderIds` and the table `GRID` / `gridLv` / `gridAll`, for the screen and its test.
// Does NOT: render anything, touch React, read the store or run commands (model/useCadre.ts does).
// Owner layer: renderer/pages/cadre. Why: moved verbatim from screens/cadre.ts (Phase 6) so it is testable without a
//   render.
// Covering test: test/cadre-page-view.test.ts.
import type { AppState, Cadre } from '../../../../shared/domain';
import type { OwnField } from '../../../../core/model/ownField';
import { isOwnFilter, ownFilterText, ownMatch } from '../../../../core/people/ownFilter';
import {
  CADRE_FILTERS,
  cadreMatch,
  cadreSearch,
  cadreStateOn,
  type CadreFilter,
  type CadreStatus,
} from '../../../../shared/cadre';
import { dayName, dayWord, dm } from '../../../../shared/dates';
import { fileWhere } from '../../../shared/lib/folderTail';
import { tabLabel } from './measuresView';

/** Status of every member by id, on one day (`undefined` = present). */
export type StatusMap = Map<string, CadreStatus | undefined>;

/**
 * Table columns as in the «Δυναμολόγιο» (Michael, 18/10): rank, Ο/Σ, last name, first name, ΑΜ, phone, role. The
 * last column (160 px) holds the row button «Δήλωσε κατάσταση» at the 40 px button size of UX step 0; the ΗΚΑΙ line
 * shows in the member's card and in the Excel.
 */
export const GRID =
  '84px 40px 114px 44px minmax(110px,1.4fr) minmax(80px,1fr) 66px 100px minmax(56px,.6fr) minmax(110px,1.4fr) 172px';

/**
 * The same columns with narrow ones before the buttons: one for each kind of leave (ΚΑ, ΑΜΔ…) and «Απαλλ.»
 * (Michael 17/11; one column per kind: comment of a colleague, #369). Below 1280 px they hide (`.cadre-tbl` in
 * legacy.css) and the table goes back to `GRID`.
 * @param nq - how many kinds of leave have a column
 */
export const gridLv = (nq: number, mid = false) =>
  mid ? `${GRID_MID}${' 64px'.repeat(nq)} 64px 100px` : GRID.replace(/ 172px$/, ' 58px'.repeat(nq) + ' 62px 172px');

// 1280 to 1439 px wide (1366×768): narrower fixed columns, so the leave days and the button «Δήλωσε» are whole.
const GRID_MID = '84px 34px 90px 40px minmax(110px,1.4fr) minmax(80px,1fr) 62px 100px minmax(48px,.5fr) minmax(80px,1.2fr)';

/** The widths of `GRID_MID`; the button of a row says «Δήλωσε» there. */
export const MID_QUERY = '(min-width: 1280px) and (max-width: 1439px)';

/**
 * «Όλη η Μονάδα» (read only, so the «Δήλωσε κατάσταση» column is empty): the column «Λόχος/Ίλη» goes after «Θέση» and
 * the empty button column leaves, so the table is no wider than the own office's. Same number of columns as `GRID`, so
 * below 1280 px the rule of `.cadre-tbl` in legacy.css lays it out too (the office gets the 1.4fr column, the status
 * the 160 px one).
 * The first column has no ▲ ▼ there, so it is only a margin.
 * @decision Michael 10/12: the office of each member shows only in «Όλη η Μονάδα › Στελέχη».
 * @param nq - how many kinds of leave have a column
 * @see test/levels-17-cadre-office.test.ts
 */
export const gridAll = (nq: number, mid = false) => {
  const leave = mid ? ' 64px' : ' 58px';
  return GRID.replace(/^84px/, '12px').replace(/ 172px$/, ' minmax(110px,1.4fr)' + leave.repeat(nq) + (mid ? ' 64px' : ' 62px'));
};

/** The grid of «Όλη η Μονάδα» below 1280 px (the same tracks as the rule of `.cadre-tbl--all` in legacy.css). */
export const GRID_ALL_NARROW =
  '12px 40px 88px 40px minmax(110px,1.4fr) minmax(80px,1fr) 66px 100px minmax(48px,.5fr) minmax(80px,1fr) 120px';

/** The views of the screen (nav param `cview`): the list, the monthly leave plan, the duties of the cadre and, from PA.4, the benefit measures. */
export const CADRE_VIEWS = [
  { value: 'list', label: 'Λίστα' },
  { value: 'plan', label: 'Πρόγραμμα αδειών' },
  { value: 'duty', label: 'Υπηρεσίες στελεχών' },
  { value: 'measures', label: 'Ευεργετικά Μέτρα' },
];

/** The tabs with the number of members who have a benefit measure today on the last one («Ευεργετικά Μέτρα (5)»). */
export const cadreTabs = (measuresN: number) =>
  CADRE_VIEWS.map((v) => (v.value === 'measures' ? { ...v, label: tabLabel(measuresN) } : v));

/** The status of every member of `all` on `date` (ISODate, local time). */
export const cadreStatusMap = (all: Cadre[], state: AppState, date: string): StatusMap =>
  new Map(all.map((c): [string, CadreStatus | undefined] => [c.id, cadreStateOn(state, c.id, date)]));

/** How many members each filter button would show. */
export const countsPerFilter = (all: Cadre[], stOf: StatusMap): Record<string, number> =>
  Object.fromEntries(CADRE_FILTERS.map(([f]) => [f, all.filter((c) => cadreMatch(f, c, stOf.get(c.id))).length]));

/**
 * The rows of the table: members matching the filter and the (deferred) search text. `filter` may be an `own:` key
 * (core/people/ownFilter.ts), which only members in strength match; `own` are the fields of the office.
 */
export const filterRows = (
  all: Cadre[],
  filter: CadreFilter,
  stOf: StatusMap,
  dq: string,
  own?: readonly OwnField[],
): Cadre[] =>
  all.filter(
    (c) =>
      (isOwnFilter(filter) ? c.active && ownMatch(own, filter, 'c:' + c.id) : cadreMatch(filter, c, stOf.get(c.id))) &&
      cadreSearch(c, dq, own),
  );

/** «Σήμερα» is the empty label; any other day is «Αύριο 13/11» style (day name, then dd/mm). */
export const dateLabel = (date: string, today: string): string =>
  date === today ? '' : dayName(date, today) + ' ' + dm(date);

/**
 * The header subtitle: the strength, and when there is any, the obstructed and absent counts for the shown day.
 * @param fixed - a read-only list: nothing moves there, so the sentence about the order goes
 */
export function cadreSub(active: number, counts: Record<string, number>, dateLbl: string, fixed = false): string {
  return (
    'Δυναμικό στελεχών: ' +
    active +
    (active
      ? ' · κωλυόμενοι ' +
        (counts.kol || 0) +
        ' · απόντες ' +
        (counts.apo || 0) +
        (dateLbl ? ' (' + dateLbl.toLowerCase() + ')' : ' σήμερα')
      : '') +
    (fixed ? '' : '. Σύρε μια γραμμή για τη σειρά της ιεραρχίας.')
  );
}

/** The parts of the «Φίλτρο: …» line: the filter name, the day and the search text, each only when it is on. */
export const activeParts = (filter: CadreFilter, dateLbl: string, dq: string, own?: readonly OwnField[]) => [
  filter !== 'all' &&
    (isOwnFilter(filter) ? ownFilterText(own, filter, 'c') : (CADRE_FILTERS.find(([k]) => k === filter)?.[1] ?? '')),
  dateLbl,
  dq.trim() && '«' + dq.trim() + '»',
];

/** The toast after a successful export: the file name (last path part, `\` or `/`), the sheets and the day. */
export const exportToastText = (file: string, hasInactive: boolean, date: string, today: string): string =>
  'Βγήκε ' +
  fileWhere(file) +
  ': στελέχη, καταστάσεις' +
  (hasInactive ? ', εκτός δύναμης' : '') +
  (date === today ? ', για σήμερα.' : ', για ' + dayWord(date, today) + ' ' + dm(date) + '.');

/**
 * The id list for `orderCadre` after moving `id` next to `to`. The position counts in the whole list, also under a
 * filter. `after`: put it behind `to`, else in front. The caller has checked `id !== to`.
 */
export function reorderIds(all: { id: string }[], id: string, to: string, after: boolean): string[] {
  const ids = all.map((c) => c.id).filter((x) => x !== id);
  const i = ids.indexOf(to);
  ids.splice(after ? i + 1 : i, 0, id);
  return ids;
}
