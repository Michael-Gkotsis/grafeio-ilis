// The host of «Εντολή για «<γραφείο>»»: opens the dialog when the store of one office below asks for it (L3.5c).
// Purpose: `OrderHost` listens to `onOrder` (a command run in the view of one office) and shows `OrderDialog`.
// Does NOT: decide what may be ordered (main tries the command on the copy) or draw anything while no ask is open.
// Owner layer: renderer/app. Why: a feature may not be imported by shared/ or by the store; the app layer may.
// Covering test: test/levels-scope-orders.test.ts.
import { useEffect, useState } from 'react';
import { OrderDialog } from '../features/order-send';
import { onOrder, type OrderAsk } from '../shared/model';

/** Mount once next to `ProposeHost` (Root does). A second ask while one is open answers the first with «Άκυρο». */
export function OrderHost() {
  const [ask, setAsk] = useState<OrderAsk | null>(null);
  useEffect(
    () =>
      onOrder((next) => {
        setAsk((old) => {
          old?.resolve(null);
          return next;
        });
      }),
    [],
  );
  return ask ? <OrderDialog ask={ask} onClose={() => setAsk(null)} /> : null;
}
