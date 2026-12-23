// The two leave warnings under the «Κατάσταση» form.
// Purpose: `StatusWarnings` shows «⚠ … θα μείνει N μέρες» per leave kind and «⚠ Δεν έχει αρκετές απαλλαγές». With notes of
//   the leave rules (core/cadre/leaveNotes.ts) all of them are one box. The status is saved anyway.
// Does NOT: compute them (model/useStatusWarnings.ts).
// Owner layer: renderer/features/cadre-edit. Why: ported from main (screens/cadre.ts StatusDialog).
// Covering test: test/cadre-leave-screens.test.ts.
import { daysTxt } from '../../../../shared/cadreBalance';
import { Alert } from '../../../shared/ui';
import './statusWarnings.css';

/** Props of `StatusWarnings`. */
export interface StatusWarningsProps {
  over: { name: string; year: number; left: number }[];
  apalOver: number | null;
  /** The notes of the leave rules. */
  notes?: string[];
}

const overText = (o: StatusWarningsProps['over'][number]) =>
  `⚠ ${o.name} ${o.year}: θα μείνει ${daysTxt(o.left)} μέρες (δεν φτάνουν). Αποθηκεύεται κανονικά.`;
const apalText = (n: number) => `⚠ Δεν έχει αρκετές απαλλαγές: θα μείνουν ${n}. Αποθηκεύεται κανονικά.`;

/** The warnings, in the order main shows them: leave kinds first, then the exemptions, then the rules. */
export function StatusWarnings({ over, apalOver, notes = [] }: StatusWarningsProps) {
  const lines = [...over.map(overText), ...(apalOver != null ? [apalText(apalOver)] : [])];
  if (notes.length)
    return (
      <Alert tone="warn">
        <span>
          {[...lines, ...notes.map((n) => '⚠ ' + n)].map((t) => (
            <span key={t} className="cadreleave__line">
              {t}
            </span>
          ))}
        </span>
      </Alert>
    );
  return (
    <>
      {lines.map((t) => (
        <Alert key={t} tone="warn">
          <span>{t}</span>
        </Alert>
      ))}
    </>
  );
}
