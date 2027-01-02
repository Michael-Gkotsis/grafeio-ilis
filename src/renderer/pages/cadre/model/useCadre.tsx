// State of the «Στελέχη» screen: search box, shown day, the dialogs, the drag order and the Excel export.
// Purpose: `useCadre`, the hooks of `CadreScreen`, in the order the screen always called them.
// Does NOT: draw anything (ui/) or hold the rules (model/view.ts).
// Owner layer: renderer/pages/cadre. Why: moved verbatim from screens/cadre.ts (Phase 6); hook order and memo
//   dependencies are unchanged.
// Covering test: test/screens-main.test.ts, test/cadre-page-view.test.ts.
import { useDeferredValue, useMemo, useState } from 'react';
import type { Cadre, CadreAbs } from '../../../../shared/domain';
import type { CadreFilter } from '../../../../shared/cadre';
import { isOwnFilter, ownFilterHas } from '../../../../core/people/ownFilter';
import { screenCadre } from '../../../../core/cadre/rankOrder';
import { addDays } from '../../../../shared/dates';
import { noteIndex } from '../../../../shared/notes';
import type { Sig } from '../../../../shared/sigs';
import { useHeadPick } from '../../../entities/doc-head';
import { useNav, useOfficeKinds, useOrg, useReadOnly, useScope, useStore } from '../../../shared/model';
import { officeColHead, totalColHead } from '../../../shared/lib/officeWords';
import { useToast } from '../../../shared/ui';
import { exportCadreXl } from './exportCadre';
import { useCadreOwn } from './useCadreOwn';
import { useLeaveCols } from './useLeaveCols';
import { activeParts, cadreStatusMap, cadreSub, countsPerFilter, dateLabel, filterRows, reorderIds } from './view';

const NO_OFFICES: NonNullable<ReturnType<typeof useScope>['all']> = [];

/**
 * The first hooks of the screen: store, nav, toast, search, the day, the dialogs, the member list and the note marks.
 * Split out of `useCadre` only to keep it short; they run first, in the same order as before.
 */
function useCadreBase() {
  const { state, today, run } = useStore();
  const nav = useNav();
  const toast = useToast();
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  // a total has only the common own fields: a filter on another one is left out there
  const asked: CadreFilter = nav.params.filter || 'all';
  const lost = !!state.joined && isOwnFilter(asked) && !ownFilterHas(state.ownFields, asked, 'c');
  const filter: CadreFilter = lost ? 'all' : asked;
  const date: string = nav.params.cdate || today;
  const days = useMemo(() => [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(today, i)), [today]);
  const [edit, setEdit] = useState<Partial<Cadre> | null>(null);
  const [stFor, setStFor] = useState<{ c: Cadre; abs?: CadreAbs } | null>(null);
  const [xl, setXl] = useState(false);
  const hp = useHeadPick('cadre');
  // P-014: the page lists by rank then name; the papers keep `orderedCadre` (core/cadre/rankOrder.ts)
  const all = useMemo(
    () => screenCadre(state.cadreList, state.settings.lists),
    [state.cadreList, state.settings.lists],
  );
  const marks = useMemo(() => noteIndex(state.notes, today), [state.notes, today]);
  const store = { state, today, run, nav, toast };
  const search = { q, setQ, dq, filter, date, days };
  return { ...store, ...search, edit, setEdit, stFor, setStFor, xl, setXl, hp, all, marks };
}

/**
 * Everything the screen reads and calls. The filter and the day come from `nav.params` (`filter`, `cdate`); the
 * member's card is a side card of the Shell, so only its id (`card`) is read here.
 * @returns the store `state` and `today`, `nav`, search `q`/`dq`, `date`, `filter`, `days`, the dialogs `edit`/`stFor`,
 *   `xl` (export running), `all`, `marks`, the drag state `drag`/`over`, `stOf`, `counts`, `rows`, `active`, `sub`,
 *   `dateLbl`, `parts`, `withOffice` («Όλη η Μονάδα»: the column «Λόχος/Ίλη»), `readOnly` (no reorder), the leave columns (`year`, `sums`, `xlLv`, `exportLeave`) and the handlers
 */
export function useCadre() {
  const b = useCadreBase();
  const { state, today, run, nav, toast, setQ, dq, filter, date, setXl, all } = b;
  // «Όλη η Μονάδα»: every member carries his office (`sub`, set by mergeCadre), shown in its own column
  const withOffice = useScope().all !== null;
  const readOnly = useReadOnly(); // no ▲ ▼, drag or Alt+↑/↓: the order of a copy never changes here (Office levels 1.7)
  const leave = useLeaveCols(withOffice);
  // Manual order (hierarchy): drag a row or Alt+↑/↓. The position counts in the whole list, also under a filter.
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<{ id: string; after: boolean } | null>(null);
  const move = (id: string, to: string, after: boolean) => {
    if (id === to) return;
    run({ t: 'orderCadre', ids: reorderIds(all, id, to, after) }, false);
  };
  const end = () => {
    setDrag(null);
    setOver(null);
  };
  // `state` is read whole by `cadreStateOn`; only absences, the schedule, the seats and settings can change a status, so
  // the deps are those (not `state`): the map must not rebuild on every unrelated state change.
  const stOf = useMemo(
    () => cadreStatusMap(all, state, date),
    [all, state.cadreAbs, state.cadreDuties, state.guards, state.dutyLog, state.settings, date],
  );
  const counts = useMemo(() => countsPerFilter(all, stOf), [all, stOf]);
  const own = useCadreOwn(leave.grid, withOffice);
  const rows = filterRows(all, filter, stOf, dq, state.ownFields);
  const active = counts.all || 0;
  const setFilter = (f: CadreFilter) => nav.set({ filter: f === 'all' ? undefined : f });
  const clear = () => {
    setQ('');
    nav.set({ filter: undefined });
  };
  const dateLbl = dateLabel(date, today);
  const exportXl = (sigs?: Sig[], hid?: string) =>
    exportCadreXl({ date, today, all, toast, setXl }, sigs, hid ?? b.hp.take());
  // The member's card is a side card of the Shell (above every screen); here only the selected row and the ↑/↓ order.
  const card: string | null = nav.params.cadre ?? null;
  const openCard = (id: string) =>
    nav.openCadre(
      id,
      rows.map((r) => r.id),
    );
  const sub = cadreSub(active, counts, dateLbl, readOnly);
  const parts = activeParts(filter, dateLbl, dq, state.ownFields);
  const dragging = { drag, setDrag, over, setOver, move, end };
  // M7a: the level below the own office; in a total the level of the offices listed
  const self = useOrg().org?.self;
  const offices = useScope().all;
  const kinds = useOfficeKinds(offices ?? NO_OFFICES);
  const subHead = offices
    ? totalColHead(self ? [self, ...offices] : offices, new Set((state.cadreList ?? []).map((c) => c.sub ?? '')), kinds)
    : officeColHead(self);
  const view = { subHead, stOf, counts, rows, active, sub, parts, dateLbl, card, openCard, withOffice, readOnly };
  return { ...b, ...dragging, ...view, ...leave, own, setFilter, clear, exportXl };
}
