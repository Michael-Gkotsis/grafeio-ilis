// The office scope context: which office the screens show (Office levels PR 1.4).
//
// Purpose: `ScopeCtx` and `useScope()`; the top bar switch and the banner read it and ask `setScope`.
// Does NOT: load a copy, guard the api or build the store (app/ScopeProvider.tsx does).
// Owner layer: renderer/shared/model. Why: without a provider (tests, a screen on its own) the scope is the own office
//   and no screen draws a switch, as for a company with no tree.
// Covering test: test/levels-scope.test.ts.
import type { SavedView } from '../../../core/tableview/savedView';
import { createContext, useContext } from 'react';
import { subOf, type ChildOffice } from '../../../core/org';
import type { AppState } from '../../../shared/domain';
import type { StoreValue } from './store';

/** The scope that joins all offices below («Όλη η Μονάδα»). Not an office id: ids are made by `crypto.randomUUID`. */
export const ALL = 'all';

/** The screens that read the state in the renderer (numbers, not the paper). The others are hidden in a child scope. */
export const SCOPE_SCREENS: readonly string[] = [
  'home',
  'strength',
  'people',
  'cadre',
  'rooms',
  'records',
  'hkai',
  'analyses',
  'ends',
  'weapons',
  'vehicles',
  'guard',
  'outs',
];

/** The id the switch marks as «Τώρα»: an office id, `sub:<id>`, `ALL` or null for the own office. */
export const shownScope = (office: ChildOffice | null, all: boolean, root?: string): string | null =>
  all ? (root ? subOf(root) : ALL) : (office?.id ?? null);

/**
 * The route params a switch of the office keeps: the day, month, tab and filters. Every param that names a person, a cadre
 * member, a seat, a room, a group of one office or a dialog is left out.
 */
const KEPT_PARAMS = new Set(
  'ptab cview cpart csiv stTab stWho stKind recTab punTab leaveTab movePhase medF filter sort ess calmonth calq calrank calst cmonth cdm cq crank guardDate outDate csex cdate pdate recDate strengthDate hkaiDate hkset svWho imFrom imAll imMonth rmTab rmK rmBy rmDay'.split(
    ' ',
  ),
);

/**
 * The screen a switch of the office opens: the same one when the new scope has it (the own office has every screen), else
 * undefined = «Σήμερα».
 */
export function keptRoute(to: string | null, view: string, params: Record<string, unknown>): ScopeRoute | undefined {
  if (to !== null && !SCOPE_SCREENS.includes(view)) return undefined;
  const kept = Object.entries(params).filter(([k, v]) => KEPT_PARAMS.has(k) && !String(v).startsWith('sub:'));
  return { view, params: Object.fromEntries(kept) };
}

/** A screen to open after a switch of the scope. */
export interface ScopeRoute {
  view: string;
  params?: Record<string, unknown>;
}

/** What `useScope()` gives. */
export interface ScopeValue {
  /** The child office shown read only, or null for the own office. */
  office: ChildOffice | null;
  /** «Όλη η Μονάδα» (PR 1.5): the offices with a copy that the joined state holds, or null. Read only, like `office`. */
  all: ChildOffice[] | null;
  /** L5.5, additive: the id of the direct child of a «<child> · όλο» scope (`all` = that child and the offices under it); missing = «Όλη η Μονάδα». */
  root?: string;
  /** L5.5, additive: the office shown is two or more steps below (not a direct child): read only, no order can be sent to it. */
  below?: true;
  /** The joined state of all offices, kept while another office is shown; it may be behind (`loadAll`). */
  allState?: AppState;
  /** Reads the joined state when none is kept or the offices changed since. */
  loadAll?: () => Promise<void>;
  /** The store of the OWN office while a child office is shown (the banner counts the orders in it), else null. */
  own?: StoreValue | null;
  /** L3.5c: orders sent in this view that the own store does not hold yet (it is read again on the next switch). */
  sent?: number;
  /** L3.5c: the order dialog calls it after a sent order. */
  noteOrder?: () => void;
  /** The own saved views after a change made here (the own store cannot be read again before the next switch). */
  views?: SavedView[];
  noteViews?: (views: SavedView[]) => void;
  /** A copy is being loaded. */
  loading: boolean;
  /**
   * Shows the own office (`null`), all offices together (`'all'`) or a child office (its id). The scope is never
   * remembered: an office with offices below starts on `'all'`, every other on itself. `route` = the screen to open there.
   */
  setScope: (id: string | null, route?: ScopeRoute) => void;
  /** The screen the last `setScope` asked for: the new shell opens on it. */
  startRoute?: ScopeRoute;
  /** Changes with each copy that is shown: the guard is set again (app/OwnPageScope.tsx). */
  epoch?: object;
  /** Reads the own store again if it is behind (orders sent, views saved). Only while the guard is off. */
  settle?: () => Promise<void>;
  /** A screen of the copy is shown again: «Όλη η Μονάδα» is read again if the own office changed. */
  back?: () => void;
  /** Why the office could not be shown (no package yet, a copy that did not open), for the banner. */
  notice: { tone: 'warn' | 'bad'; title: string } | null;
  /** Closes `notice`. */
  closeNotice: () => void;
}

export const ScopeCtx = createContext<ScopeValue>({
  office: null,
  all: null,
  loading: false,
  setScope: () => {},
  notice: null,
  closeNotice: () => {},
});

/** The scope of the nearest provider. */
export const useScope = (): ScopeValue => useContext(ScopeCtx);
