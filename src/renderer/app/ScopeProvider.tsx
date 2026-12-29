// Shows one office at a time: the own office, or a child office read only (Office levels PR 1.4).
//
// Purpose: `ScopeProvider` keeps the scope (never remembered: an office with offices below starts on «Όλη η …» once per
//   run, every other on itself). For a child office it asks main
//   for the copy (`orgMirror`), turns on the guard of the bridge (`window.api.guard(true)`, shared/ipc/guard.ts), and gives the screens a store whose
//   `state` is the copy and whose changes only show the read-only sentence. Going back puts everything as it was.
// The copy does not go stale: when an office below, the time of its last package or the day changes, the shown copy is
//   fetched again quietly (same key, no «Φόρτωση…»; a newer switch wins, a failed fetch keeps the old copy). A scope whose
//   office is gone goes to the total, else to the own office.
// Does NOT: draw the switch or the banner (ScopeSwitch.tsx, ScopeBanner.tsx), write anything or keep the copy after leaving.
// Owner layer: renderer/app. Why: the screens stay as they are; they read `useStore()` and do not know the scope. The
//   children are keyed by the scope, so the shell opens again: on the screen the switch asked for (`startRoute`), else on
//   «Σήμερα». The joined state of all offices is kept (`allState`) for the office buttons (widgets/office-row).
//   The pages of the own office stay own under any scope: app/OwnPageScope.tsx, which also sets the guard per page.
// «Όλη η Μονάδα» also holds the own office, so it is read again when the person comes back to it from an own page where he
//   changed something (`back`, useOwnStamp.ts).
// Fail closed: no copy or a copy that did not open = the own office stays and a notice says why.
// The saved views of the table page are written to the OWN database through `api.viewCmd`; `views` holds the answer until then.
// L3.5c: in the view of ONE office a command is an order (scopeStore.ts); the screens' own success toasts of it are dropped
//   (`ToastFilter`) and the own store is read again after a switch of the scope when an order was sent (`useOrdersSent`).
// Covering test: test/levels-scope.test.ts, test/levels-scope-orders.test.ts, test/higher-office-{start,fresh}.test.ts.
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { applyAmbient } from '../../core/ambient';
import { isMainDesk } from '../../core/org';
import {
  ScopeCtx,
  StoreCtx,
  useOrg,
  useStore,
  type ScopeRoute,
  type ScopeValue,
  type StoreValue,
} from '../shared/model';
import { ToastFilter, type ToastIn } from '../shared/ui';
import { useToast } from '../ui';
import {
  ALL,
  OWN,
  READ_ONLY,
  missingText,
  orderTargetOf,
  planShows,
  scopeMark,
  scopePlan,
  type ScopePlan,
} from './scopeModel';
import { ORDER_MARK, readOnlyStore } from './scopeStore';
import { useOwnStamp } from './useOwnStamp';
import type { AppState } from '../../shared/domain';
import type { ChildOffice, OrgFile } from '../../core/org';
import type { SavedView } from '../../core/tableview/savedView';

const NO_COPY = 'Δεν υπάρχει αντίγραφο';

/** A toast of a screen after a command that became an order (its «Αναίρεση» is `ORDER_MARK`): the order dialog said it. */
const dropOrderToast = (t: ToastIn): boolean => !!t.actions?.includes(ORDER_MARK);

/**
 * The orders sent in the view of one office (L3.5c). Main keeps them in the OWN database, but the own store cannot be
 * read again while the guard is on (`boot` is blocked), so the banner adds `sent` and `settle` reads the own store again
 * once the guard is off (on every switch of the scope).
 */
function useOrdersSent(refresh: () => Promise<void>) {
  const [sent, setSent] = useState(0);
  const count = useRef(0);
  const [views, setViews] = useState<SavedView[]>();
  const changed = useRef(false);
  const noteViews = useCallback((v: SavedView[]) => {
    changed.current = true;
    setViews(v);
  }, []);
  const noteOrder = useCallback(() => {
    count.current += 1;
    setSent(count.current);
  }, []);
  const settle = useCallback(async () => {
    if (!count.current && !changed.current) return;
    count.current = 0;
    changed.current = false;
    setSent(0);
    await refresh();
    setViews(undefined);
  }, [refresh]);
  return { sent, noteOrder, settle, saved: { noteViews, ...(views && { views }) } };
}

/**
 * The start of an office with offices below: once per run, when the org file has been read, the total is shown. A desk
 * that is not the main one has no copies. Returns true while the screen must wait, so the own page does not flash first.
 */
function useStartOnTotal(
  org: OrgFile | null,
  unread: boolean,
  expected: boolean,
  setScope: (id: string) => Promise<void>,
) {
  const [starting, setStarting] = useState(expected);
  const started = useRef(false);
  useEffect(() => {
    if (started.current || (!org && !unread)) return;
    started.current = true;
    if (!org) return setStarting(false); // the office file could not be read: the own office
    const { joined, numbers = [] } = scopePlan(org, ALL);
    if (!isMainDesk(org) || !(joined.length || numbers.length)) return setStarting(false);
    setStarting(true);
    void setScope(ALL).finally(() => setStarting(false));
  }, [org, unread]);
  return starting;
}

/** A failed call answers like a refused one: no «Φόρτωση…» for ever. */
const failed = (e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : String(e) });

/** The copy a scope shows: one office, or the joined state. */
function fetchScope(plan: ScopePlan) {
  if (plan.office) return window.api.orgMirror(plan.office.id).catch(failed);
  return window.api.orgMerged(plan.root).catch(failed);
}

/** The notice for a copy that could not be shown: no package yet, or the reason main gave. */
const failNotice = (office: ChildOffice | undefined, error: string): ScopeValue['notice'] =>
  office && error.startsWith(NO_COPY) ? { tone: 'warn', title: missingText(office) } : { tone: 'bad', title: error };

/** A copy on the screen. */
interface Shown {
  /** The scope id it was asked with, the switch that asked (`ask`) and the `scopeMark` it was read at. */
  id: string;
  ask: number;
  mark: string;
  /** The `useOwnStamp` number it was read at. */
  stamp: number;
  office: ChildOffice | null;
  all: ChildOffice[] | null;
  root?: string;
  copy: AppState;
}

/** The copy of a plan as it is put on the screen. */
const shownOf = (at: Pick<Shown, 'id' | 'ask' | 'mark' | 'stamp'>, plan: ScopePlan, copy: AppState): Shown => ({
  ...at,
  office: plan.office ?? null,
  all: plan.office ? null : [...plan.joined, ...(plan.numbers ?? [])],
  ...(plan.root && { root: plan.root }),
  copy,
});

/** The joined state of all offices, kept while another one is shown. At most one. */
interface Kept {
  state: AppState;
  mark: string;
  stamp: number;
}

/**
 * Keeps the last joined state of `ALL`, for the office buttons of the screens of one office, and reads it on request when
 * there is none or the offices changed. It is dropped when nothing below has a copy any more.
 */
function useKeptAll(shown: Shown | null, org: OrgFile | null, mark: string, stamp: MutableRefObject<number>) {
  const kept = useRef<Kept>();
  const reading = useRef('');
  const [, setRead] = useState(0);
  if (shown?.id === ALL) kept.current = { state: shown.copy, mark: shown.mark, stamp: shown.stamp };
  if (org && kept.current && !planShows(scopePlan(org, ALL))) kept.current = undefined;
  const loadAll = useCallback(async () => {
    const plan = scopePlan(org, ALL);
    if (shown?.id === ALL || kept.current?.mark === mark || reading.current === mark || !plan.joined.length) return;
    reading.current = mark;
    const at = stamp.current;
    const r = await fetchScope(plan);
    reading.current = '';
    if (!r.ok) return;
    kept.current = { state: r.state, mark, stamp: at };
    setRead((n) => n + 1);
  }, [org, mark, shown?.id]);
  return { kept, loadAll };
}

interface Fresh {
  shown: Shown | null;
  mark: string;
  org: OrgFile | null;
  ask: MutableRefObject<number>;
  stamp: MutableRefObject<number>;
  /** Grows each time a screen of the copy is shown again. */
  backs: number;
  setShown: Dispatch<SetStateAction<Shown | null>>;
  setScope: (id: string | null) => Promise<void>;
}

/**
 * Fetches the shown copy again when `mark` is not the one it was read at, or (the total) when the own office changed. A
 * switch that is under way wins.
 */
function useFreshCopy({ shown, mark, org, ask, stamp, backs, setShown, setScope }: Fresh) {
  useEffect(() => {
    if (!shown || !org || shown.ask !== ask.current) return;
    const at = stamp.current;
    if (shown.mark === mark && (shown.id !== ALL || shown.stamp === at)) return;
    const plan = scopePlan(org, shown.id);
    if (!planShows(plan)) {
      // its office was removed
      void setScope(shown.id !== ALL && planShows(scopePlan(org, ALL)) ? ALL : null);
      return;
    }
    let live = true;
    void fetchScope(plan).then((r) => {
      if (live && r.ok && shown.ask === ask.current) setShown(shownOf({ ...shown, mark, stamp: at }, plan, r.state));
    });
    return () => {
      live = false;
    };
  }, [shown, mark, backs]);
}

/** The part of `ScopeValue` that says which copy is shown. */
const shownValue = (org: OrgFile | null, shown: Shown | null) => ({
  office: shown?.office ?? null,
  all: shown?.all ?? null,
  ...(shown?.root && { root: shown.root }),
  ...(shown?.office && !orderTargetOf(org, shown.office) && { below: true as const }),
  ...(shown && { epoch: shown }),
});

/** The key of the children: a new one opens the shell again. */
const scopeKey = (shown: Shown | null): string =>
  shown?.office?.id ?? (shown?.all ? (shown.root ? 'sub:' + shown.root : ALL) : OWN);

interface Switching {
  org: OrgFile | null;
  mark: string;
  leave: () => void;
  settle: () => Promise<void>;
  kept: MutableRefObject<Kept | undefined>;
  ask: MutableRefObject<number>;
  route: MutableRefObject<ScopeRoute | undefined>;
  stamp: MutableRefObject<number>;
  setShown: Dispatch<SetStateAction<Shown | null>>;
  setLoading: Dispatch<SetStateAction<boolean>>;
  setNotice: Dispatch<SetStateAction<ScopeValue['notice']>>;
}

/** `ScopeValue.setScope`: reads the copy of the asked scope and puts it on the screen; a newer switch wins. */
function useSwitch(to: Switching) {
  const { org, mark, leave, settle, kept, ask, route, stamp, setShown, setLoading, setNotice } = to;
  const setScope = useCallback(
    async (id: string | null, asked?: ScopeRoute) => {
      const n = ++ask.current;
      route.current = asked;
      setNotice(null);
      leave();
      await settle();
      // L5.5: a `sub:<child>` scope joins that child and the offices under it; ALL joins every office (flat tree = the children)
      const plan = scopePlan(org, id);
      const { office, root } = plan;
      if (!planShows(plan) && org && (id === ALL || root)) {
        setShown(null);
        setLoading(false);
        setNotice({ tone: 'warn', title: 'Δεν έχει έρθει ακόμα πακέτο από κανένα γραφείο.' });
        return;
      }
      if (!planShows(plan)) {
        setShown(null);
        setLoading(false);
        return;
      }
      // the total kept from before is still right: it opens at once
      const old = id === ALL ? kept.current : undefined;
      const same = old && old.mark === mark && old.stamp === stamp.current ? old : undefined;
      setLoading(!same);
      const at = same?.stamp ?? stamp.current;
      const r = same ? { ok: true as const, state: same.state } : await fetchScope(plan);
      if (n !== ask.current) return;
      setLoading(false);
      if (!r.ok) {
        setShown(null);
        setNotice(failNotice(office, r.error));
        return;
      }
      window.api.guard(true);
      setShown(shownOf({ id: id!, ask: n, mark, stamp: at }, plan, r.state));
    },
    [org, mark, leave, settle],
  );
  return setScope;
}

/** Wraps the shell; the own store comes from Root, the copy from main. */
export function ScopeProvider({ children }: { children: ReactNode }) {
  const own = useStore();
  const { org, unread } = useOrg();
  const toast = useToast();
  const [shown, setShown] = useState<Shown | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<ScopeValue['notice']>(null);
  const { stamp, backs, back } = useOwnStamp(own.state);
  const ask = useRef(0); // a newer switch makes an older answer useless
  const route = useRef<ScopeRoute | undefined>(undefined);
  const { sent, noteOrder, settle, saved } = useOrdersSent(own.refresh);
  // The guard is a flag in the preload (reset by a reload of the window): off at start, and off when this provider goes.
  const leave = useCallback(() => window.api.guard?.(false), []);
  useEffect(() => {
    leave();
    return leave;
  }, [leave]);
  const mark = scopeMark(org, own.today);
  const { kept, loadAll } = useKeptAll(shown, org, mark, stamp);
  const setScope = useSwitch({ org, mark, leave, settle, kept, ask, route, stamp, setShown, setLoading, setNotice });
  useFreshCopy({ shown, mark, org, ask, stamp, backs, setShown, setScope });
  const store = useMemo(
    () => (shown ? readOnlyStore(own, shown.copy, () => toast({ text: READ_ONLY }), orderTargetOf(org, shown.office)) : own),
    [own, shown, toast, org],
  );
  const starting = useStartOnTotal(org, !!unread, !!own.boot?.hasOffices, setScope);
  applyAmbient(store.state, ['namesakes', 'unit']);
  const value = useMemo<ScopeValue>(
    () => ({
      ...shownValue(org, shown),
      own: shown ? own : null,
      sent,
      noteOrder,
      ...saved,
      loading,
      setScope,
      loadAll,
      ...(kept.current && { allState: kept.current.state }),
      ...(route.current && { startRoute: route.current }),
      settle,
      back,
      notice,
      closeNotice: () => setNotice(null),
    }),
    [shown, own, org, sent, noteOrder, saved.views, loading, setScope, notice, loadAll, kept.current],
  );
  return scopeTree(value, store, scopeKey(shown), starting ? <div className="empty">Φόρτωση…</div> : children);
}

/** The providers under the scope; the children are keyed by the scope (the shell opens again on «Σήμερα»). */
const scopeTree = (value: ScopeValue, store: StoreValue, key: string, children: ReactNode) => (
  <ScopeCtx.Provider value={value}>
    <StoreCtx.Provider value={store}>
      <ToastFilter drop={dropOrderToast}>
        <Fragment key={key}>{children}</Fragment>
      </ToastFilter>
    </StoreCtx.Provider>
  </ScopeCtx.Provider>
);
