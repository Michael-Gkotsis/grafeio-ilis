// The state of the page: the open view and period (route), and the one open panel.
//
// Purpose: `useTableview()` = view, def, the panel and the list behind a number.
// Does NOT: ask for the table (useTable.ts) or draw.
// Owner layer: renderer/pages/tableview. Why: the view and the period live in the route, so «Πίσω» brings them back;
//   an open panel is only of this visit.
// Covering test: test/tableview-screen.test.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import { isSub, scopeList, subOf } from '../../../../core/org';
import type { PeriodSpec, TableDef, WhoResult } from '../../../../core/tableview';
import { useNav, useOrg, useScope, useStore } from '../../../shared/model';
import type { Live } from './ownLive';
import { periodText } from './period';
import { goneText, missingFilters, pickView, type PageView } from './savedViews';
import { useChart } from './useChart';
import { useSetup } from './useSetup';
import { useViews } from './useViews';
import { askScopeOf, defOf, titleOf } from './views';
import type { Shown } from './useTable';

/** The tabs of «Ρύθμιση του πίνακα». */
export type SetupKey = 'rows' | 'cols' | 'filters' | 'sort' | 'period' | 'compare';

/** The open panel. */
export type Panel =
  | { k: 'setup'; tab: SetupKey }
  | { k: 'meaning'; col: string }
  /** The window «Δική μου στήλη»: `id` = a saved column to change, `from` = the first column of a new one. */
  | { k: 'own'; id?: string; from?: string }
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
function useSwitchOpen() {
  const nav = useNav();
  const [switching, setSwitching] = useState(false);
  useEffect(() => {
    if (!nav.params.tvs) return;
    setSwitching(true);
    nav.set({ tvs: undefined });
  }, [nav.params.tvs]);
  return [switching, setSwitching] as const;
}

/** What can be compared: what is shown decides it, not what the table asks. */
function useComparable(org: ReturnType<typeof useOrg>['org'], hasOffices: boolean, base: string) {
  /** The offices below that can be compared. */
  const offices = useMemo(
    () =>
      org && hasOffices ? scopeList(org, base === 'own' ? 'ALL' : base).map(({ id, name }) => ({ id, name })) : [],
    [org, hasOffices, base],
  );
  return { offices, everyOffice: base === 'ALL' || isSub(base) };
}

/** Whose numbers the table asks: a comparison of offices reads them all, one of soldiers or rooms reads what is shown. */
function scopeFor(def: TableDef, view: PageView, base: string, hasOffices: boolean): string {
  if (!hasOffices) return base;
  const by = def.cmp?.by;
  if (by === 'office') return base === 'own' ? 'ALL' : base;
  if (by && by !== 'period') return base;
  return askScopeOf(view, base);
}

/** The view of the route, the table asked, and the panel. */
export function useTableview() {
  const nav = useNav();
  const { org } = useOrg();
  const { office, all, root } = useScope();
  // the view of ONE office below is about that office: «Όλη η Μονάδα» is not offered there
  const hasOffices = !office && (org?.children.length ?? 0) > 0;
  const views = useViews(hasOffices);
  const view = pickView(views.list, nav.params.tvw, views.tvFirst);
  const setup = useSetup(view, nav.params.tvp);
  const { def } = setup;
  const { state, today } = useStore();
  const base = office ? office.id : all ? (root ? subOf(root) : 'ALL') : 'own';
  const scope = scopeFor(def, view, base, hasOffices);
  const comparable = useComparable(org, hasOffices, base);
  // the columns of the view that do not exist here: left out with a line that says so, or (a filter) the table stops
  const gone = goneText(state, defOf(view, nav.params.tvp), view.saved?.names);
  const blocked = missingFilters(state, def);
  const { panel, setPanel, open, close } = usePanelState();
  const [live, setLive] = useState<Live | null>(null);
  const [switching, setSwitching] = useSwitchOpen();
  const chart = useChart(view.id);
  return {
    hasOffices,
    /** «Πίνακας | Γράφημα». */
    chart,
    view,
    /** The name over the table: the view's, unless its lines are now something else. */
    title: titleOf(view, def, scope === 'ALL' || isSub(scope), today),
    views,
    gone,
    /** Columns of the filters that do not exist here; the table is not asked while there are any. */
    blocked,
    /** Whose numbers: 'own', an office id, 'ALL' or a part of the tree. */
    scope,
    ...comparable,
    def,
    setup,
    /** The table with the draft of the window «Δική μου στήλη», else null. */
    live: panel?.k === 'own' ? live : null,
    setLive,
    /** True when the table is over the offices below, which cannot show the columns of one office only. */
    allOffices: scope === 'ALL' || isSub(scope),
    key: view.id + '|' + periodText(def.period),
    panel,
    open,
    close,
    switching,
    setSwitching,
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
    /** «Πάρ' το πίσω»: the ready view with its own period. */
    revert: () => {
      setup.drop();
      nav.set({ tvp: undefined });
    },
    /** A bar button: opens its tab, closes it when it is open, else switches. */
    toggle: (tab: SetupKey) => {
      if (panel?.k === 'setup' && panel.tab === tab) close();
      else open({ k: 'setup', tab });
    },
  };
}

/** What `useTableview` returns. */
export type TableviewModel = ReturnType<typeof useTableview>;
