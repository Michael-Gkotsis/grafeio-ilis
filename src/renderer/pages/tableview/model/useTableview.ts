// The state of the page: the open view and period (route), and the one open panel.
//
// Purpose: `useTableview()` = view, def, the panel and the list behind a number.
// Does NOT: ask for the table (useTable.ts) or draw.
// Owner layer: renderer/pages/tableview. Why: the view and the period live in the route, so «Πίσω» brings them back;
//   an open panel is only of this visit.
// Covering test: test/tableview-screen.test.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import { isSub, scopeList, subOf } from '../../../../core/org';
import { selfOffice } from '../../../../core/org/ownLine';
import { officeLabel } from '../../../../core/org/poolView';
import { picksMen, type PeriodSpec, type TableDef, type WhoResult } from '../../../../core/tableview';
import { useNav, useOrg, useScope, useStore } from '../../../shared/model';
import { listTable, type ListAt } from './openAsTable';
import type { OfficeRef } from './compare';
import { openLookOf } from './openLook';
import type { Live } from './ownLive';
import { periodText } from './period';
import { fitSteps } from './timeSplit';
import { goneText, missingFilters, pickView, type PageView } from './savedViews';
import { useChart } from './useChart';
import { ROOMS_VIEW, useRoomsTable } from './roomsTable';
import { type Setup, useSetup } from './useSetup';
import { useViews } from './useViews';
import { useOfficeWords, wordsFor } from './officeWords';
import { askScopeOf, defOf, titleOf } from './views';
import type { Shown } from './useTable';
import type { AppState } from '../../../../shared/domain';

/** The tabs of «Ρύθμιση του πίνακα». */
export type SetupKey = 'rows' | 'cols' | 'period' | 'view' | 'filters' | 'sort' | 'compare';

/** The open panel. */
export type Panel =
  /** `add` = opened by «+ Στήλη» / «+ Γραμμή»: its title says so. */
  | { k: 'setup'; tab: SetupKey; add?: boolean }
  | { k: 'meaning'; col: string }
  /** The window «Δική μου στήλη»: `id` = a saved column to change, `from` = the first column of a new one. */
  | { k: 'own'; id?: string; from?: string }
  /** An own row of an older version, to read or change. */
  | { k: 'ownRow'; id: string }
  | { k: 'who'; row: string; col: string; rowLabel: string };

/** The list behind the number of the open panel: undefined while it is asked. */
export function useWho(panel: Panel | null, shown: Shown | null): WhoResult | undefined {
  const { state } = useStore();
  const [who, setWho] = useState<WhoResult>();
  const seq = useRef(0);
  const row = panel?.k === 'who' ? panel.row : '';
  const col = panel?.k === 'who' ? panel.col : '';
  useEffect(() => {
    const mine = ++seq.current;
    setWho(undefined);
    if (!row || !shown) return;
    const ask = async () => {
      const r = await window.api
        .tableWho(shown.scope, shown.def, row, col, shown.moment)
        .catch((e: unknown): WhoResult => ({ ok: false, error: String(e) }));
      if (mine === seq.current) setWho(r);
    };
    void ask();
  }, [row, col, shown?.answer, state]);
  return who;
}

/** The one open panel; closing it gives the focus back to what opened it. */
function usePanelState() {
  const [panel, setPanel] = useState<Panel | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const open = (next: Panel) => {
    if (!panel) opener.current = document.activeElement as HTMLElement | null;
    setPanel(next);
  };
  const close = () => {
    setPanel(null);
    // why the timer: the control may be drawn again when the panel leaves
    const back = opener.current;
    setTimeout(() => back?.isConnected && back.focus(), 0);
  };
  return { panel, setPanel, open, close };
}

/** The view switch; Ctrl+K «Διάλεξε πίνακα…» opens it once. */
export function useSwitchOpen() {
  const nav = useNav();
  const [switching, setSwitching] = useState(false);
  useEffect(() => {
    if (!nav.params.tvs) return;
    setSwitching(true);
    nav.set({ tvs: undefined });
  }, [nav.params.tvs]);
  return [switching, setSwitching] as const;
}

/** The offices in tree order; one below another says whose it is and how deep it is. */
export function comparableOffices(list: { id: string; name: string; up?: string }[]): OfficeRef[] {
  const byId = new Map(list.map((o) => [o.id, o]));
  const depthOf = (o: { up?: string }): number => {
    const above = o.up ? byId.get(o.up) : undefined;
    return above ? depthOf(above) + 1 : 0;
  };
  return list.map((o) => {
    const depth = depthOf(o);
    if (!depth) return { id: o.id, name: o.name };
    return { id: o.id, name: officeLabel({ name: o.name, via: byId.get(o.up!)?.name }), depth };
  });
}

/** What can be compared: what is shown decides it, not what the table asks. */
function useComparable(org: ReturnType<typeof useOrg>['org'], hasOffices: boolean, base: string, own: AppState) {
  // the own office is one of them in the total, as main reads it
  const total = base === 'own' || base === 'ALL';
  const mine = org && hasOffices && total ? selfOffice(org, own) : null;
  /** The offices that can be compared: the own one first, then those below. */
  const offices = useMemo(() => {
    if (!org || !hasOffices) return [];
    const below = scopeList(org, base === 'own' ? 'ALL' : base);
    return comparableOffices(mine ? [mine, ...below] : below);
  }, [org, hasOffices, base, !!mine]);
  return { offices, everyOffice: base === 'ALL' || isSub(base) };
}

/** Whose numbers the table asks: a comparison of offices reads them all, one of soldiers or rooms reads what is shown. */
/** @see askScopeOf */
export function scopeFor(def: TableDef, view: PageView, base: string, hasOffices: boolean): string {
  if (!hasOffices) return base;
  const by = def.cmp?.by;
  if (by === 'office') return base === 'own' ? 'ALL' : base;
  if (by && by !== 'period') return base;
  return askScopeOf(view, base);
}

/** The name over the table, and «Άνοιξε ως πίνακα»: the soldiers of a list become the lines of the changed table. */
function useOpenList(setup: Setup, viewTitle: string, done: () => void) {
  const { state } = useStore();
  const nav = useNav();
  // why `picksMen`: without its soldiers the table is no longer what the title says
  const listTitle = setup.title && picksMen(setup.def) && !setup.def.cmp ? setup.title : '';
  const openList = (shown: Shown, at: ListAt, title: string) => {
    const next = listTable(state, shown.def, at, shown.moment);
    setup.open(next, title);
    // the period of a table lives in the route (a compared period brings its own days)
    if (periodText(next.period) !== periodText(shown.def.period)) nav.set({ tvp: periodText(next.period) });
    done();
  };
  return {
    /** The words of the list it was opened from, else the name of the view. */
    title: listTitle || viewTitle,
    /** The table was opened from a list: it is a new one, never written over the view. */
    isList: !!listTitle || !!setup.apart,
    openList,
  };
}

/** The ways to another view or period; each drops the changed table. */
function useViewMoves(p: {
  view: PageView;
  views: ReturnType<typeof useViews>;
  setup: Setup;
  setPanel: (panel: Panel | null) => void;
  setSwitching: (on: boolean) => void;
}) {
  const { view, views, setup, setPanel, setSwitching } = p;
  const nav = useNav();
  return {
    pickView: (id: string) => {
      setPanel(null);
      setSwitching(false);
      setup.drop();
      // a period belongs to the view that was open: another view starts with its own
      nav.set({ tvw: id, tvp: undefined });
    },
    /** A view was saved, written over or made: it is the open one, unchanged. */
    showSaved: (id: string) => {
      setSwitching(false);
      setup.drop();
      nav.set({ tvw: id, tvp: undefined });
    },
    /** Keeps the open view on the screen while the first view of this PC changes. */
    setFirst: (id: string) => {
      if (nav.params.tvw !== view.id) nav.set({ tvw: view.id });
      views.setFirst(id);
    },
    setPeriod: (spec: PeriodSpec) => nav.set({ tvp: periodText(spec) }),
    /** «Πάρ' το πίσω»: the view with its own period. */
    revert: () => {
      setup.drop();
      nav.set({ tvp: undefined });
    },
  };
}

/** The open lines of a tree of offices; another view starts closed. */
export function useOpenLines(view: string) {
  const [kept, setKept] = useState<{ view: string; keys: ReadonlySet<string> }>({ view, keys: new Set() });
  const open = useMemo(() => (kept.view === view ? kept.keys : new Set<string>()), [kept, view]);
  const toggle = (key: string) => {
    const keys = new Set(open);
    if (!keys.delete(key)) keys.add(key);
    setKept({ view, keys });
  };
  return { open, toggle };
}

/** The view of the route, the table asked, and the panel. */
export function useTableview() {
  const nav = useNav();
  const { org } = useOrg();
  const { office, all, root, own } = useScope();
  // the view of ONE office below is about that office: «Όλη η Μονάδα» is not offered there
  const hasOffices = !office && (org?.children.length ?? 0) > 0;
  const views = useViews();
  const picked = pickView(views.list, nav.params.tvw, views.tvFirst);
  // why: with no view the screen draws this page only for a table that another page asked for
  const view = picked ?? ROOMS_VIEW;
  const setup = useSetup(view, nav.params.tvp);
  const { state, today } = useStore();
  useRoomsTable(setup);
  const def = fitSteps(state, setup.def, today);
  const base = office ? office.id : all ? (root ? subOf(root) : 'ALL') : 'own';
  const scope = scopeFor(def, view, base, hasOffices);
  // with the total chosen `state` is the joined one: the own people are in the own store
  const comparable = useComparable(org, hasOffices, base, own?.state ?? state);
  // the columns of the view that do not exist here: left out with a line that says so, or (a filter) the table stops
  const gone = goneText(state, defOf(view, nav.params.tvp), view.saved.names);
  const blocked = missingFilters(state, def);
  const { panel, setPanel, open, close } = usePanelState();
  const [live, setLive] = useState<Live | null>(null);
  const [switching, setSwitching] = useSwitchOpen();
  const chart = useChart(view.id, openLookOf(view, views.tvLook));
  const lines = useOpenLines(view.id);
  // the name of the view, unless its lines are now something else
  const words = useOfficeWords();
  // a table of another page has its own name while its lines stay what they were
  const named = setup.apart ?? view;
  const allOffices = scope === 'ALL' || isSub(scope);
  const viewTitle = titleOf(named, def, allOffices, today, wordsFor(def, words, org?.self.id), state);
  const list = useOpenList(setup, viewTitle, () => {
    chart.show(false);
    setPanel(null);
  });
  const moves = useViewMoves({ view, views, setup, setPanel, setSwitching });
  return {
    hasOffices,
    /** «Πίνακας | Γράφημα». */
    chart,
    /** The open lines of a tree of offices. */
    lines,
    view,
    ...list,
    views,
    gone,
    /** Columns of the filters that do not exist here; the table is not asked while there are any. */
    blocked,
    /** Whose numbers: 'own', an office id, 'ALL' or a part of the tree. */
    scope,
    ...comparable,
    def,
    setup,
    /** The table with the draft of the window «Δική μου στήλη» or «Δική μου γραμμή», else null. */
    live: panel?.k === 'own' || panel?.k === 'ownRow' ? live : null,
    setLive,
    /** True when the table is over the offices below, which cannot show the columns of one office only. */
    allOffices: scope === 'ALL' || isSub(scope),
    key: view.id + '|' + periodText(def.period),
    panel,
    open,
    close,
    switching,
    setSwitching,
    ...moves,
    /** A bar button: opens its tab, closes it when it is open, else switches. */
    toggle: (tab: SetupKey) => {
      if (panel?.k === 'setup' && panel.tab === tab) close();
      else open({ k: 'setup', tab });
    },
  };
}

/** What the panel of an own column or row needs: the page, or the guide with its own draft. */
export type OwnHost = Pick<TableviewModel, 'def' | 'allOffices' | 'scope' | 'setLive' | 'open'> & {
  setup: Pick<Setup, 'change'>;
};

/** What `useTableview` returns. */
export type TableviewModel = ReturnType<typeof useTableview>;
