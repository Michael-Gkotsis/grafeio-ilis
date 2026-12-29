// The line under the top bar about the office shown (Office levels PR 1.4).
//
// Purpose: `ScopeBanner` says «Φόρτωση…» while a copy loads, why a copy could not be shown (no package yet), and for ONE
//   office below a line only when orders wait there («Δες τες») or its numbers are late (`officeLine`).
// Does NOT: load or switch anything (ScopeProvider.tsx), or repeat whose numbers these are: the switch in the top bar says it.
// Owner layer: renderer/app. Why: a line that is always there is not read; this one shows only when there is news.
// Covering test: test/levels-scope-orders.test.ts, test/higher-office-start.test.ts.
import { lazy, Suspense, useState } from 'react';
import { childById, officeInTree, pendingOf } from '../../core/org';
import { Button } from '../ui';
import { NextStep } from '../shared/ui';
import { StoreCtx, useOrg, useScope, useStore } from '../shared/model';
import { officeLine } from './scopeModel';

// The dialog of «Ανταλλαγή» comes on demand: the first file of the app does not grow.
const OrdersDialog = lazy(async () => ({ default: (await import('../pages/exchange')).OrdersDialog }));

export function ScopeBanner() {
  const { office, own, sent, loading, notice, closeNotice } = useScope();
  const { org } = useOrg();
  const { today } = useStore();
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
  if (!office || !org) return null;
  // L3.5c: the orders of the OWN office that this office has not confirmed yet (the own store holds `ordersOut`), plus the
  //   ones sent in this view; «Δες τες» only when the own store holds them all (it is read again after the switch).
  // L5.5: an office two or more steps down is not a child, so nothing can be ordered there
  const child = childById(org, office.id);
  const waiting = child
    ? (own ? pendingOf(own.state, office.id, child.ordersDone ?? []).length : 0) + (sent ?? 0)
    : 0;
  const line = officeLine(officeInTree(org, office.id) ?? office, waiting, today, org.remindDays);
  if (!line) return null;
  return (
    <>
      <NextStep
        tone={line.tone}
        title={line.title}
        actions={
          waiting > 0 &&
          !sent && (
            <Button variant="outline" onClick={() => setSeeOrders(true)}>
              Δες τες
            </Button>
          )
        }
      />
      {seeOrders && child && own && (
        <Suspense fallback={null}>
          <StoreCtx.Provider value={own}>
            <OrdersDialog child={child} org={org} onClose={() => setSeeOrders(false)} />
          </StoreCtx.Provider>
        </Suspense>
      )}
    </>
  );
}
