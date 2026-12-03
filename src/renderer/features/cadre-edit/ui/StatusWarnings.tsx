// The two leave warnings under the «Κατάσταση» form.
// Purpose: `StatusWarnings` shows «⚠ … θα μείνει N μέρες» per leave kind and «⚠ Δεν έχει αρκετές απαλλαγές». The status is saved anyway.
// Does NOT: compute them (model/useStatusWarnings.ts).
// Owner layer: renderer/features/cadre-edit. Why: ported from main (screens/cadre.ts StatusDialog).
// Covering test: test/cadre-leave-screens.test.ts.
import { daysTxt } from '../../../../shared/cadreBalance';
import { Alert } from '../../../shared/ui';

/** Props of `StatusWarnings`. */
export interface StatusWarningsProps {
  over: { name: string; year: number; left: number }[];
  apalOver: number | null;
}

/** The warnings, in the order main shows them: leave kinds first, then the exemptions. */
export function StatusWarnings({ over, apalOver }: StatusWarningsProps) {
  return (
    <>
      {over.map((o) => (
        <Alert key={o.name + o.year} tone="warn">
          <span>
            ⚠ {o.name} {o.year}: θα μείνει {daysTxt(o.left)} μέρες (δεν φτάνουν). Αποθηκεύεται κανονικά.
          </span>
        </Alert>
      ))}
      {apalOver != null && (
        <Alert tone="warn">
          <span>⚠ Δεν έχει αρκετές απαλλαγές: θα μείνουν {apalOver}. Αποθηκεύεται κανονικά.</span>
        </Alert>
      )}
    </>
  );
}
