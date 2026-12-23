// The table «Ανά ομάδα βαθμών (γραμμές της ΗΚΑΙ)» with a small bar for each group.
// Purpose: `CadreTable`: one row per ΗΚΑΙ row that has cadre, a «Σύνολο» row, and the line under it
//   «Άνδρες n · Γυναίκες n» (only when somebody has `Cadre.sex`).
// Does NOT: count anything (the rows are `groupRows` and `countOf`) or filter.
// Owner layer: renderer/pages/strength. Why: @decision Michael 15/12 (PA.3, B10): the groups ARE the cadre rows of the
//   ΗΚΑΙ, so every row of the paper has the same numbers here. The widths of the bar go through CSS variables.
// Covering test: test/screens-strength-who.test.ts.
import type { CSSProperties } from 'react';
import { Card } from '../../../shared/ui';
import { HK } from '../../../../shared/unit';
import { useStore } from '../../../shared/model';
import { strengthShows } from '../model/plain';
import type { CadreCounts, GroupRow } from '../model/cadreStrength';

/** Props of `CadreTable`. */
export interface CadreTableProps {
  rows: GroupRow[];
  sum: CadreCounts;
  sex: { men: number; women: number } | null;
}

const pct = (n: number, of: number): string => (of ? Math.round((n / of) * 1000) / 10 : 0) + '%';

/** The small bar: present, prevented and absent as parts of the group. */
function Bar({ n }: { n: CadreCounts }) {
  const style = {
    '--w-ok': pct(n.present, n.total),
    '--w-warn': pct(n.kol, n.total),
    '--w-bad': pct(n.away, n.total),
  } as CSSProperties;
  return (
    <div className="strength__stack" style={style} aria-hidden="true">
      <i className="strength__stack-ok" />
      <i className="strength__stack-warn" />
      <i className="strength__stack-bad" />
    </div>
  );
}

/** The card with the groups. */
export function CadreTable({ rows, sum, sex }: CadreTableProps) {
  const { hkai } = strengthShows(useStore().state.settings);
  const line = (key: string, label: string, n: CadreCounts, cls?: string) => (
    <tr key={key} className={cls}>
      <th scope="row" className="strength__tc strength__tc--row">
        {label}
      </th>
      <td className="strength__tc num">{n.total}</td>
      <td className="strength__tc num">{n.present}</td>
      <td className="strength__tc num">{n.kol}</td>
      <td className="strength__tc num">{n.away}</td>
      <td className="strength__tc strength__tbl-bar">
        <Bar n={n} />
      </td>
    </tr>
  );
  return (
    <Card title={hkai ? 'Ανά ομάδα βαθμών (γραμμές της ' + HK() + ')' : 'Ανά ομάδα βαθμών'}>
      <table className="strength__tbl">
        <thead>
          <tr>
            <th scope="col" className="strength__tc strength__tc--head">
              Ομάδα
            </th>
            <th scope="col" className="strength__tc strength__tc--head num">
              Δύν.
            </th>
            <th scope="col" className="strength__tc strength__tc--head num">
              Παρ.
            </th>
            <th scope="col" className="strength__tc strength__tc--head num">
              Κωλ.
            </th>
            <th scope="col" className="strength__tc strength__tc--head num">
              Απ.
            </th>
            <th scope="col" className="strength__tc strength__tc--head" aria-label="Μπάρα" />
          </tr>
        </thead>
        <tbody>
          {rows.map((g) => line(g.row, g.label, g))}
          {line('sum', 'Σύνολο', sum, 'strength__tbl-sum')}
        </tbody>
      </table>
      <p className="strength__legend">
        <span className="strength__key strength__key--ok">Παρόντες</span>
        <span className="strength__key strength__key--warn">Κωλυόμενοι</span>
        <span className="strength__key strength__key--bad">Απόντες</span>
        {sex && (
          <span>
            Άνδρες {sex.men} · Γυναίκες {sex.women}
          </span>
        )}
      </p>
    </Card>
  );
}
