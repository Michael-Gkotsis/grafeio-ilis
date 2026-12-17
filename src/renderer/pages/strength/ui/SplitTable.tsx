// The card «Κατάσταση × Οργανική / ΕΣΣΟ / Όλοι» of Δύναμη (PF.2 follow-up, Michael 17/12, mockup A27).
// Purpose: `SplitTable`, a plain table of the rows `splitTable` made; nothing is drawn without rows.
// Does NOT: build the views or decide when it shows (`StrengthScreen`: only with guests and «Όλοι»).
// Owner layer: renderer/pages/strength. Why: one place for the table look; a class on every cell (no bare `td` rule).
// Covering test: test/pf2-split-table-screen.test.ts.
import { cx } from '../../../shared/lib/cx';
import type { SplitRow } from '../model/splitTable';

/** Props of {@link SplitTable}. */
export interface SplitTableProps {
  rows: SplitRow[];
  /** The word of the guests in the header: «ΕΣΣΟ» or «ΕΣΣΟ 2026 Δ΄». */
  guests: string;
}

/** The table; the last row (`total`) is bold. */
export function SplitTable({ rows, guests }: SplitTableProps) {
  return (
    <table className="stsplit">
      <thead>
        <tr>
          <th className="stsplit__h">Κατάσταση</th>
          <th className="stsplit__h stsplit__h--n">Οργανική</th>
          <th className="stsplit__h stsplit__h--n">{guests}</th>
          <th className="stsplit__h stsplit__h--n">Όλοι</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} className={cx('stsplit__row', r.total && 'stsplit__row--total')}>
            <th scope="row" className="stsplit__c stsplit__c--label">
              {r.label}
            </th>
            <td className="stsplit__c stsplit__c--n">{r.o}</td>
            <td className="stsplit__c stsplit__c--n">{r.e}</td>
            <td className="stsplit__c stsplit__c--n">{r.all}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
