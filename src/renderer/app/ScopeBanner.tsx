// The line under the top bar about the office shown (Office levels PR 1.4).
//
// Purpose: `ScopeBanner` says «Βλέπεις τον … με στοιχεία της …» with «Γύρνα στο γραφείο σου» while a child office is shown,
//   «Φόρτωση…» while its copy loads, and the reason when a copy could not be shown (no package yet).
// Does NOT: load or switch anything (ScopeProvider.tsx; the button only calls `setScope(null)`).
// Owner layer: renderer/app. Why: a screen of a child office is read only; the person must always see whose numbers these are.
// Covering test: test/levels-scope.test.ts (words), test/levels-scope-render.test.tsx.
import { lazy, Suspense, useState } from 'react';
import { childById, pendingOf } from '../../core/org';
import { Button } from '../ui';
import { NextStep } from '../shared/ui';
import { StoreCtx, useOrg, useScope } from '../shared/model';
import { allBannerText, bannerText, subBannerText, orderBannerText, waitingOrders } from './scopeModel';

// The dialog of «Ανταλλαγή» comes on demand: the first file of the app does not grow.
const OrdersDialog = lazy(async () => ({ default: (await import('../pages/exchange')).OrdersDialog }));

export function ScopeBanner() {
  const { office, all, root, own, sent, loading, notice, closeNotice, setScope } = useScope();
  const { org } = useOrg();
  const [seeOrders, setSeeOrders] = useState(false);
  if (loading) return <div className="empty">Φόρτωση…</div>;
  if (notice) {
    return (
      <NextStep
        tone={notice.tone}
        title={notice.title}
        actions={
          <Button variant="outline" onClick={closeNotice}>
            Εντάξει
          </Button>
        }
      />
    );
  }
  if (all && org) {
    return (
      <NextStep
        tone="info"
        title={
          root
            ? subBannerText(org, root, all.length)
            : allBannerText(all.length, org.self, all.filter((c) => !childById(org, c.id)).length)
        }
        actions={<Button onClick={() => setScope(null)}>Γύρνα στο γραφείο σου</Button>}
      />
    );
  }
  if (!office) return null;
  // L5.5: an office two or more steps down is not a child: nothing can be ordered there, the words are the plain ones
  if (org && !childById(org, office.id)) {
    return (
      <NextStep
        tone="info"
        title={bannerText(office)}
        actions={<Button onClick={() => setScope(null)}>Γύρνα στο γραφείο σου</Button>}
      />
    );
  }
  // L3.5c: the orders of the OWN office that this office has not confirmed yet (the own store holds `ordersOut`), plus the
  //   ones sent in this view; «Δες τες» only when the own store holds them all (it is read again after the switch)
  const child = org ? (childById(org, office.id) ?? office) : office;
  const waiting = (own ? pendingOf(own.state, office.id, child.ordersDone ?? []).length : 0) + (sent ?? 0);
  return (
    <>
      <NextStep
        tone="info"
        title={orderBannerText(office) + (waiting ? ' · ' + waitingOrders(waiting) : '')}
        actions={
          <>
            {waiting > 0 && !sent && (
              <Button variant="outline" onClick={() => setSeeOrders(true)}>
                Δες τες
              </Button>
            )}
            <Button onClick={() => setScope(null)}>Γύρνα στο γραφείο σου</Button>
          </>
        }
      />
      {seeOrders && org && own && (
        <Suspense fallback={null}>
          <StoreCtx.Provider value={own}>
            <OrdersDialog child={child} org={org} onClose={() => setSeeOrders(false)} />
          </StoreCtx.Provider>
        </Suspense>
      )}
    </>
  );
}
