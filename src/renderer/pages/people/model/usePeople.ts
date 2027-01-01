// State of the «Δυναμολόγιο» list: search, the route filters, the shown day, the rows and the dialogs.
// Purpose: `usePeople`, the hooks of the list, in the order the screen always called them.
// Does NOT: draw anything (ui/) or hold the rules (model/view.ts).
// Owner layer: renderer/pages/people. Why: moved verbatim from screens/people.ts (Phase 6); hook order, memo
//   dependencies and the identity of the callbacks (`open`, `matches`, `listFor`) are unchanged: the rows are memo
//   components in a VirtualList and a new callback would redraw all ~240 of them.
// Covering test: test/screens-main.test.ts, test/perf.test.ts, test/people-page-view.test.ts.
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { addDays } from '../../../../shared/dates';
import { platoonShort, platoonsOf, roomNums, unitOf, type Person } from '../../../../shared/domain';
import { SUB_CHIPS_MAX, essoRows, isUnit, subRows } from '../../../../shared/mode';
import { noteIndex } from '../../../../shared/notes';
import { strengthAt } from '../../../../shared/rules';
import { filterStatus, type RosterFilter } from '../../../../shared/rosterLists';
import { collator, normGreek } from '../../../../shared/text';
import { useHeadPick } from '../../../entities/doc-head';
import { searchPeople } from '../../../entities/person';
import { useRowH } from '../../../shared/lib/prefs';
import { useNowMin } from '../../../shared/lib/clock';
import { useNav, useOfficeKinds, useOpenFrom, useOrg, useScope, useShownUnit, useStore, useReadOnly } from '../../../shared/model';
import { officeColHead, totalColHead } from '../../../shared/lib/officeWords';
import { useMedia, useToast, useViewportHeight } from '../../../shared/ui';
import {
  DEF_SORT,
  countFilters,
  inPlace,
  allFilters,
  OWN_COL,
  passesFilter,
  religionRows,
  eidRows,
  roomCounts,
  sortRows,
  statusMap,
  type Filt,
  type SortState,
} from './view';
import type { OwnField } from '../../../../core/model/ownField';
import { useEssoSplit } from '../../../features/esso-split';
import { useOwnCols } from '../../../features/own-find';
import { ownFilterGroups, isOwnFilter, ownFilterHas } from '../../../../core/people/ownFilter';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { peopleActions } from './peopleActions';
import { filterOpen, hiddenCols } from './peopleShown';
import { usePick } from './pick';

/**
 * The first hooks of the list: store, nav, toast, phone width, search, note marks, the route filters and the
 * dialog switches. Split out of `usePeople` only to keep it short; they run first, in the same order as before.
 */
function usePeopleBase() {
  const { state, today, run, undoMark } = useStore();
  const nav = useNav();
  const toast = useToast();
  const mobile = useMedia('(max-width: 767px)');
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  // ένδειξη «έχει σημειώσεις» δίπλα στο όνομα
  const marks = useMemo(() => noteIndex(state.notes, today), [state.notes, today]);
  // φίλτρα στα params της οθόνης, ώστε να τα θυμάται όταν γυρνάς (Shell)
  const unitMode = isUnit(state.settings);
  // why: a ΕΣΣΟ or sub-unit filter kept from unit mode does not apply after a switch back to a centre
  const keep = nav.params.filter && (unitMode || !/^(esso|sub):|^eke$/.test(String(nav.params.filter)));
  const D = dutyShows(state.settings);
  // a total has only the common own fields: a filter on another one is left out there
  const lost =
    !!state.joined && isOwnFilter(nav.params.filter) && !ownFilterHas(state.ownFields, String(nav.params.filter), 'p');
  const filter: string =
    keep && filterOpen(String(nav.params.filter), D) && !lost
      ? nav.params.filter
      : 'all';
  const unitP: string = nav.params.unit || 'all';
  // ουλαμός που θυμόταν η οθόνη αλλά δεν υπάρχει πια (άλλαξε όνομα στις Ρυθμίσεις): όλη η Ίλη
  const unit =
    unitP === 'all' || platoonsOf(state.settings).some((u) => platoonShort(u.name) === unitP) ? unitP : 'all';
  const room: number | null = nav.params.room ?? null;
  const date: string = nav.params.pdate && nav.params.pdate >= today ? nav.params.pdate : today;
  const own = useOwnCols('p');
  const readOnly = useReadOnly();
  // an own column that is not shown any more does not sort the list
  const sortBy: SortState = nav.params.sort || DEF_SORT;
  const sort = !sortBy.k.startsWith(OWN_COL) || own.cols.some((f) => OWN_COL + f.id === sortBy.k) ? sortBy : DEF_SORT;
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState<false | 'one' | 'many'>(false);
  const [xl, setXl] = useState(false);
  const hp = useHeadPick('roster');
  // από το τέλος της Νέας ΕΣΣΟ: ανοίγει κατευθείαν η γρήγορη εισαγωγή (και από το Ctrl+K)
  useEffect(() => {
    if (nav.params.quickAdd) {
      setAdding(nav.params.quickAdd === 'one' ? 'one' : 'many');
      nav.set({ quickAdd: undefined });
    }
  }, [nav.params.quickAdd]);
  const route = { filter, unit, room, date, sort, unitMode };
  const dialogs = { saving, setSaving, adding, setAdding, xl, setXl, hp };
  return {
    D,
    own,
    readOnly,
    noCols: hiddenCols(D),
    state,
    today,
    run,
    undoMark,
    nav,
    toast,
    mobile,
    q,
    setQ,
    dq,
    marks,
    ...route,
    ...dialogs,
  };
}

const NO_OFFICES: NonNullable<ReturnType<typeof useScope>['all']> = [];

/** The heading of the office column: the level below the own office (M7a); in a total, that of the offices listed. */
function useSubHead(offices: ReturnType<typeof useScope>['all'], people: Person[]): string {
  const self = useOrg().org?.self;
  const names = useMemo(() => new Set(people.map((p) => p.sub ?? '')), [people]);
  const kinds = useOfficeKinds(offices ?? NO_OFFICES);
  if (!offices) return officeColHead(self);
  return totalColHead(self ? [self, ...offices] : offices, names, kinds);
}

// The choices of «Δικά μου πεδία»: from everybody in strength, counted in the chosen platoon and room.
function useOwnGroups(fields: OwnField[], active: Person[], here: (p: Person) => boolean, deps: unknown[]) {
  return useMemo(() => {
    const key = (p: Person) => 'p:' + p.id;
    return ownFilterGroups(fields, active.map(key), active.filter(here).map(key));
  }, [fields, active, ...deps]);
}

/**
 * Who is shown: the platoons, the days, the statuses of the shown day, the filter callbacks, the chip counts, the
 * rooms, the saved-list counts and the sorted rows. `matches` and `listFor` keep their dependency lists, because the
 * saved-list counts and the rows depend on their identity.
 */
function useRoster(b: ReturnType<typeof usePeopleBase>) {
  const { state, today, dq, filter, date, sort, unitMode } = b;
  const offices = useScope().all;
  const all = offices !== null;
  // a platoon or room number means another room in each office, so a total has neither
  const unit = all ? 'all' : b.unit;
  const room = all ? null : b.room;
  const subHead = useSubHead(offices, state.people);
  const shown = useShownUnit();
  const { org } = useOrg();
  const tree = !!org && (!!org.parent || org.children.length > 0);
  // ουλαμοί από τις Ρυθμίσεις › Θάλαμοι και ουλαμοί (προεπιλογή 1–4 → 1ος, 5–8 → 2ος)
  const UNITS = useMemo(
    () => [
      { value: 'all', label: shown.all },
      ...platoonsOf(state.settings).map((u) => ({
        value: platoonShort(u.name),
        label: platoonShort(u.name),
        tip: u.rooms.length ? `Θάλαμοι ${roomNums(state.settings, u.rooms)}` : 'Χωρίς θαλάμους',
      })),
    ],
    [state.settings.rooms, shown.all],
  );
  const days = useMemo(() => [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(today, i)), [today]);
  const active = useMemo(() => state.people.filter((p) => p.active), [state.people]);
  const views = (state.settings.views || []).filter(
    (v) => filterOpen(v.filter, b.D) && (!all || (v.unit === 'all' && v.room == null)),
  );
  const lists = state.settings.lists;
  const withSt = filter === 'leave' || filter === 'pun';
  // σήμερα: όποιος γύρισε από άδεια ως τώρα είναι πάλι παρών (Michael, 20/10), με την ίδια στιγμή που μετρά το «Σήμερα»
  const nowM = useNowMin();
  const at = date === today ? strengthAt(state.rules, date, today, nowM) : -1;
  // ... και ο εξοδούχος/ΔΝ με την ώρα, όπως η Δύναμη (αλλιώς δεν θα συμφωνούσαν οι Παρόντες του «Σήμερα» με αυτή τη λίστα)
  const ssOf = useMemo(() => statusMap(active, state, date, today, at), [active, state, date, today, at]);
  const place = (p: Person, f: Filt) => inPlace(p, f, (x) => unitOf(x, state.settings));
  const matches = useCallback(
    (p: Person, f: Filt) => place(p, f) && passesFilter(p, f.filter, ssOf.get(p.id) || [], state.settings.lists, date, state.ownFields),
    [ssOf, state.settings.rooms, date, state.ownFields],
  );
  const listFor = useCallback(
    (f: Filt, text: string) =>
      (f.filter === 'inactive'
        ? state.people.filter((p) => !p.active).sort((a, c) => collator.compare(a.last, c.last))
        : searchPeople(state.people, text, state.settings, state.ownFields)
      ).filter((p) => matches(p, f)),
    [state.people, state.ownFields, matches],
  );
  // πόσοι ταιριάζουν σε κάθε φίλτρο (στον επιλεγμένο ουλαμό/θάλαμο), για να φαίνεται πριν πατήσεις
  const counts = useMemo(
    () => countFilters(state.people, ssOf, (p) => place(p, { unit, room, filter: 'all' }), unitMode, date),
    [state.people, ssOf, unit, room, state.settings.rooms, unitMode, date],
  );
  const essoList = useMemo(() => (unitMode ? essoRows(active) : []), [unitMode, active]);
  // Λόχοι / Ίλες: ως 6 ονόματα κουμπιά με πλήθος, περισσότερα dropdown δίπλα στον θάλαμο
  const subList = useMemo(
    () => (unitMode ? subRows(state.people, allFilters(all).subNamesFromList ? state.settings.lists : undefined) : []),
    [unitMode, state.people, state.settings.lists, all],
  );
  const relList = useMemo(() => religionRows(active, state.settings.lists), [active, state.settings.lists]);
  const eidList = useMemo(() => eidRows(active, state.settings.lists), [active, state.settings.lists]);
  const rooms = useMemo(() => roomCounts(active), [active]);
  const ownGroups = useOwnGroups(b.own.fields, active, (p) => place(p, { unit, room, filter: 'all' }), [
    unit,
    room,
    state.settings.rooms,
  ]);
  const viewN = useMemo(() => views.map((v) => listFor(v, v.q).length), [views, listFor]);
  const curView = views.find(
    (v) => v.unit === unit && v.room === room && v.filter === filter && normGreek(v.q) === normGreek(dq.trim()),
  );
  const E = useEssoSplit(); // PD.2b: «Οργανική / ΕΣΣΟ / Όλοι» cuts the rows drawn (no guests = nothing changes)
  const rows = useMemo(() => {
    const all = sortRows(listFor({ unit, room, filter }, dq), sort, !!dq, lists, b.own.cols);
    return E.split && E.val !== 'all' ? all.filter(E.keep) : all;
  }, [dq, filter, unit, room, sort, listFor, lists, b.own.cols, E.split, E.val, E.keep]);
  const total = active.length;
  const sub = { essoList, subList, withSub: subList.length > 0, subChips: subList.length <= SUB_CHIPS_MAX };
  return { all, unit, room, subHead, gen: shown.gen, tree, UNITS, days, active, total, views, lists, withSt, ssOf, counts, rooms, ownGroups, relList, eidList, viewN, curView, rows, E, ...sub };
}

/** The hooks of the «Δυναμολόγιο» list, in the order the screen always called them. */
export function usePeople() {
  const b = usePeopleBase();
  const r = useRoster(b);
  const open = useOpenFrom(r.rows);
  const height = useViewportHeight(b.mobile ? 380 : 350);
  const rowH = useRowH(46, 40);
  const narrow = useMedia('(max-width: 1279px)');
  // under 800 px high the sentence under the title goes and «Υπογραφές στο χαρτί…» is a row of «Περισσότερα»
  const short = useMedia('(max-height: 799px)');
  const [sigsOpen, setSigsOpen] = useState(false);
  const noPR = useMedia('(max-width: 1599px)');
  const actions = peopleActions({ ...b, ...r });
  const stOf = (p: Person) => (r.withSt ? filterStatus(b.filter as RosterFilter, r.ssOf.get(p.id) || []) : undefined);
  const pick = usePick();
  const [leaving, setLeaving] = useState(false);
  const [skipping, setSkipping] = useState(false); // «Χωρίς υπηρεσία ως…» (PR 2.4)
  return {
    ...b,
    ...r,
    open,
    height,
    rowH,
    narrow,
    short,
    sigsOpen,
    setSigsOpen,
    noPR,
    stOf,
    ...actions,
    pick,
    leaving,
    setLeaving,
    skipping,
    setSkipping,
  };
}
