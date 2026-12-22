// The state of the page: the open view and period (route), and the one open panel.
//
// Purpose: `useTableview()` = view, def, the panel and the list behind a number.
// Does NOT: ask for the table (useTable.ts) or draw.
// Owner layer: renderer/pages/tableview. Why: the view and the period live in the route, so «Πίσω» brings them back;
//   an open panel is only of this visit.
// Covering test: test/tableview-screen.test.ts.
import { useEffect, useRef, useState } from 'react';
import { subOf } from '../../../../core/org';
import type { PeriodSpec, WhoResult } from '../../../../core/tableview';
import { useNav, useOrg, useScope, useStore } from '../../../shared/model';
import { periodText } from './period';
import { askScopeOf, defOf, viewOf } from './views';
import type { Shown } from './useTable';

/** The open panel. */
export type Panel =
  | { k: 'period' }
  | { k: 'meaning'; col: string }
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

/** The view of the route, the table asked, and the panel. */
export function useTableview() {
  const nav = useNav();
  const { org } = useOrg();
  const { office, all, root } = useScope();
  // the view of ONE office below is about that office: «Όλη η Μονάδα» is not offered there
  const hasOffices = !office && (org?.children.length ?? 0) > 0;
  const view = viewOf(nav.params.tvw, hasOffices);
  const def = defOf(view, nav.params.tvp);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [switching, setSwitching] = useState(false);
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
  // Ctrl+K «Διάλεξε πίνακα…» opens the switch once
  useEffect(() => {
    if (!nav.params.tvs) return;
    setSwitching(true);
    nav.set({ tvs: undefined });
  }, [nav.params.tvs]);
  return {
    hasOffices,
    view,
    /** Whose numbers: 'own', an office id, 'ALL' or a part of the tree. */
    scope: askScopeOf(view, office ? office.id : all ? (root ? subOf(root) : 'ALL') : 'own'),
    def,
    key: view.id + '|' + periodText(def.period),
    panel,
    open,
    close,
    switching,
    setSwitching,
    pickView: (id: string) => {
      setPanel(null);
      setSwitching(false);
      // a period belongs to the view that was open: another view starts with its own
      nav.set({ tvw: id, tvp: undefined });
    },
    setPeriod: (spec: PeriodSpec) => nav.set({ tvp: periodText(spec) }),
  };
}

/** What `useTableview` returns. */
export type TableviewModel = ReturnType<typeof useTableview>;
