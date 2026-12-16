// Shows one office at a time: the own office, or a child office read only (Office levels PR 1.4).
//
// Purpose: `ScopeProvider` keeps the scope (starts on the own office, never remembered). For a child office it asks main
//   for the copy (`orgMirror`), turns on the guard of the bridge (`window.api.guard(true)`, shared/ipc/guard.ts), and gives the screens a store whose
//   `state` is the copy and whose changes only show the read-only sentence. Going back puts everything as it was.
// Does NOT: draw the switch or the banner (ScopeSwitch.tsx, ScopeBanner.tsx), write anything or keep the copy after leaving.
// Owner layer: renderer/app. Why: the screens stay as they are; they read `useStore()` and do not know the scope. The
//   children are keyed by the scope, so the shell opens again on «Σήμερα» of the copy (and of the own office on return).
// Fail closed: no copy or a copy that did not open = the own office stays and a notice says why.
// Covering test: test/levels-scope.test.ts.
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { applyAmbient } from '../../core/ambient';
import { childById } from '../../core/org';
import { ScopeCtx, StoreCtx, useOrg, useStore, type ScopeValue } from '../shared/model';
import { useToast } from '../ui';
import { ALL, OWN, READ_ONLY, missingText } from './scopeModel';
import { readOnlyStore } from './scopeStore';
import type { AppState } from '../../shared/domain';
import type { ChildOffice } from '../../core/org';

const NO_COPY = 'Δεν υπάρχει αντίγραφο';

/** L3.5c: one office shown = its changes are orders for it; «Όλη η Μονάδα» has no such office. */
const orderTarget = (office: ChildOffice | null) => (office ? { id: office.id, name: office.name } : undefined);

/** Wraps the shell; the own store comes from Root, the copy from main. */
export function ScopeProvider({ children }: { children: ReactNode }) {
  const own = useStore();
  const { org } = useOrg();
  const toast = useToast();
  const [shown, setShown] = useState<{ office: ChildOffice | null; all: ChildOffice[] | null; copy: AppState } | null>(
    null,
  );
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<ScopeValue['notice']>(null);
  const ask = useRef(0); // a newer switch makes an older answer useless
  // The guard is a flag in the preload (reset by a reload of the window): off at start, and off when this provider goes.
  const leave = useCallback(() => window.api.guard?.(false), []);
  useEffect(() => {
    leave();
    return leave;
  }, [leave]);
  const setScope = useCallback(
    async (id: string | null) => {
      const n = ++ask.current;
      setNotice(null);
      leave();
      const withCopy = org?.children.filter((c) => c.last) ?? [];
      const office = org && id && id !== OWN && id !== ALL ? childById(org, id) : undefined;
      if (id === ALL && withCopy.length === 0 && org) {
        setShown(null);
        setLoading(false);
        setNotice({ tone: 'warn', title: 'Δεν έχει έρθει ακόμα πακέτο από κανένα γραφείο.' });
        return;
      }
      if (!office && !(id === ALL && org)) {
        setShown(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      const r = office ? await window.api.orgMirror(office.id) : await window.api.orgMerged();
      if (n !== ask.current) return;
      setLoading(false);
      if (!r.ok) {
        setShown(null);
        setNotice(
          office && r.error.startsWith(NO_COPY)
            ? { tone: 'warn', title: missingText(office) }
            : { tone: 'bad', title: r.error },
        );
        return;
      }
      window.api.guard(true);
      setShown({ office: office ?? null, all: office ? null : withCopy, copy: r.state });
    },
    [org, leave],
  );
  const store = useMemo(
    () => (shown ? readOnlyStore(own, shown.copy, () => toast({ text: READ_ONLY }), orderTarget(shown.office)) : own),
    [own, shown, toast],
  );
  applyAmbient(store.state, ['namesakes', 'unit']);
  const value = useMemo<ScopeValue>(
    () => ({
      office: shown?.office ?? null,
      all: shown?.all ?? null,
      own: shown ? own : null,
      loading,
      setScope,
      notice,
      closeNotice: () => setNotice(null),
    }),
    [shown, own, loading, setScope, notice],
  );
  return (
    <ScopeCtx.Provider value={value}>
      <StoreCtx.Provider value={store}>
        <Fragment key={shown?.office?.id ?? (shown?.all ? ALL : OWN)}>{children}</Fragment>
      </StoreCtx.Provider>
    </ScopeCtx.Provider>
  );
}
