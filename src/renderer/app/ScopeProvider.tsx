// Shows one office at a time: the own office, or a child office read only (Office levels PR 1.4).
//
// Purpose: `ScopeProvider` keeps the scope (starts on the own office, never remembered). For a child office it asks main
//   for the copy (`orgMirror`), closes `window.api` for the own data (`installGuard`), and gives the screens a store whose
//   `state` is the copy and whose changes only show the read-only sentence. Going back puts everything as it was.
// Does NOT: draw the switch or the banner (ScopeSwitch.tsx, ScopeBanner.tsx), write anything or keep the copy after leaving.
// Owner layer: renderer/app. Why: the screens stay as they are; they read `useStore()` and do not know the scope. The
//   children are keyed by the scope, so the shell opens again on «Σήμερα» of the copy (and of the own office on return).
// Fail closed: no copy, a copy that did not open, or an api that cannot be guarded = the own office stays and a notice says why.
// Covering test: test/levels-scope.test.ts.
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { applyAmbient } from '../../core/ambient';
import { childById } from '../../core/org';
import { ScopeCtx, StoreCtx, useOrg, useStore, type ScopeValue } from '../shared/model';
import { useToast } from '../ui';
import { installGuard } from './officeGuard';
import { OWN, READ_ONLY, missingText } from './scopeModel';
import { readOnlyStore } from './scopeStore';
import type { AppState } from '../../shared/domain';
import type { ChildOffice } from '../../core/org';

const NO_COPY = 'Δεν υπάρχει αντίγραφο';
const NO_GUARD = 'Δεν μπορώ να δείξω αυτό το γραφείο με ασφάλεια. Το γραφείο σου μένει ως έχει.';

/** Wraps the shell; the own store comes from Root, the copy from main. */
export function ScopeProvider({ children }: { children: ReactNode }) {
  const own = useStore();
  const { org } = useOrg();
  const toast = useToast();
  const [shown, setShown] = useState<{ office: ChildOffice; copy: AppState } | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<ScopeValue['notice']>(null);
  const restore = useRef<(() => void) | null>(null);
  const ask = useRef(0); // a newer switch makes an older answer useless
  const leave = useCallback(() => {
    restore.current?.();
    restore.current = null;
  }, []);
  useEffect(() => leave, [leave]);
  const setScope = useCallback(
    async (id: string | null) => {
      const n = ++ask.current;
      setNotice(null);
      leave();
      const office = org && id && id !== OWN ? childById(org, id) : undefined;
      if (!office) {
        setShown(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      const r = await window.api.orgMirror(office.id);
      if (n !== ask.current) return;
      setLoading(false);
      if (!r.ok) {
        setShown(null);
        setNotice(
          r.error.startsWith(NO_COPY) ? { tone: 'warn', title: missingText(office) } : { tone: 'bad', title: r.error },
        );
        return;
      }
      restore.current = installGuard();
      if (!restore.current) return setNotice({ tone: 'bad', title: NO_GUARD });
      setShown({ office, copy: r.state });
    },
    [org, leave],
  );
  const store = useMemo(
    () => (shown ? readOnlyStore(own, shown.copy, () => toast({ text: READ_ONLY })) : own),
    [own, shown, toast],
  );
  applyAmbient(store.state, ['namesakes', 'unit']);
  const value = useMemo<ScopeValue>(
    () => ({ office: shown?.office ?? null, loading, setScope, notice, closeNotice: () => setNotice(null) }),
    [shown, loading, setScope, notice],
  );
  return (
    <ScopeCtx.Provider value={value}>
      <StoreCtx.Provider value={store}>
        <Fragment key={shown?.office.id ?? OWN}>{children}</Fragment>
      </StoreCtx.Provider>
    </ScopeCtx.Provider>
  );
}
