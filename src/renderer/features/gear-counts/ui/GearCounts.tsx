// The counters and the table by type of a register that is only counts («Οπλισμός», «Οχήματα» of a total or an office below).
//
// Purpose: `GearCounts` draws the number tiles, whatever the page puts between (`children`) and one row for each type.
// Does NOT: count (core/assets/gear.ts) or change anything: it has no buttons.
// Owner layer: renderer/features/gear-counts. Why: the two pages show the same shape and pages may not import pages.
// Covering test: test/levels-total-gear.test.ts.
import type { ReactNode } from 'react';
import { cx } from '../../../shared/lib/cx';

/** One number tile; `tone` colours it when it is over 0. */
export interface GearTile {
  label: string;
  n: number;
  tone?: 'ok' | 'warn' | 'bad';
}

/** One row of the table: a type and its numbers. */
export interface GearLine {
  name: string;
  cells: number[];
}

export interface GearCountsProps {
  tiles: GearTile[];
  /** The heading of the first column («Τύπος», «Κατηγορία»). */
  first: string;
  /** The headings of the number columns. */
  heads: string[];
  lines: GearLine[];
  /** Shown when there is no line. */
  empty: string;
  /** Drawn between the tiles and the table. */
  children?: ReactNode;
}

export function GearCounts({ tiles, first, heads, lines, empty, children }: GearCountsProps) {
  return (
    <>
      <div className="gearc__kpis">
        {tiles.map((t) => (
          <div key={t.label} className={cx('gearc__kpi', t.tone && t.n > 0 && 'gearc__kpi--' + t.tone)}>
            <span className="gearc__n">{t.n}</span>
            <span className="gearc__l">{t.label}</span>
          </div>
        ))}
      </div>
      {children}
      {lines.length === 0 ? (
        <div className="ui-card empty">{empty}</div>
      ) : (
        <div className="gearc">
          <table className="gearc__table">
            <thead>
              <tr>
                <th scope="col">{first}</th>
                {heads.map((h) => (
                  <th key={h} scope="col" className="gearc__num">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.name}>
                  <th scope="row">{l.name}</th>
                  {l.cells.map((n, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: the columns are fixed
                    <td key={i} className="gearc__num">
                      {n}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
