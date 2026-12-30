// The table of a total with one row for each office and a line «Σύνολο» (pictures 2 and 6 of the plan).
//
// Purpose: `OfficeTable` draws the lines of model/rows.ts; ▸ / ▾ opens the offices under one, a press on a name shows
//   that office on the same screen.
// Does NOT: count anybody (the page passes the numbers of each office and the total) or load a copy.
// «Σήμερα» also gives a head (`title`, `aside`), a mark after a name (`marks`), names that open nothing (`closed`) and
//   a line under the table (`note`).
// Owner layer: renderer/widgets/office-table. Why: «Δύναμη», «ΗΚΑΙ» and «Σήμερα» of a total show the same table.
// Open rows are screen state only. Nothing is drawn outside a total.
// Covering test: test/office-table.test.ts.
import { useState, type CSSProperties, type ReactNode } from 'react';
import { officeNodes, tierRow } from '../../../../core/org';
import { useNav, useOrg, useScope } from '../../../shared/model';
import { hasPeople, leftOut, tableRows, type Cell, type OfficeLine, type OfficeValues } from '../model/rows';

export interface OfficeTableProps {
  /** The headings of the number columns. */
  heads: string[];
  /** The numbers of each office that the total counts. */
  values: OfficeValues;
  /** The numbers of the whole total: what the page shows above. */
  total: Cell[];
  /** The column that is the strength of an office; missing = an office shows when any column has a number over 0. */
  strength?: number;
  title?: string;
  /** At the right of the title. */
  aside?: string;
  /** Office id → what is drawn after its name. */
  marks?: ReadonlyMap<string, ReactNode>;
  /** Offices whose name is not a button. */
  closed?: ReadonlySet<string>;
  /** One line under the table. */
  note?: string;
}

interface RowProps {
  line: OfficeLine;
  mark?: ReactNode;
  /** Missing: the name is plain text. */
  onOpen?: () => void;
  onTwist: () => void;
}

function Row({ line, mark, onTwist, onOpen }: RowProps) {
  return (
    <tr>
      <th
        scope="row"
        className={line.depth ? 'officetable__sub' : undefined}
        style={line.depth ? ({ '--officetable-depth': line.depth } as CSSProperties) : undefined}
      >
        {line.twist && (
          <button
            type="button"
            className="officetable__tw"
            aria-expanded={line.twist === 'open'}
            aria-label={'Τα γραφεία κάτω από: ' + line.name}
            onClick={onTwist}
          >
            {line.twist === 'open' ? '▾' : '▸'}
          </button>
        )}
        {onOpen ? (
          <button type="button" className="officetable__name" onClick={onOpen}>
            {line.name}
          </button>
        ) : (
          line.name
        )}
        {mark}
      </th>
      {line.cells.map((n, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the columns are fixed
        <td key={i} className="officetable__num">
          {n}
        </td>
      ))}
    </tr>
  );
}

export function OfficeTable(props: OfficeTableProps) {
  const { heads, values, total, strength, title, aside, marks, closed, note } = props;
  const { org } = useOrg();
  const { all, root, setScope } = useScope();
  const nav = useNav();
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  if (!org || !all) return null;
  const own = hasPeople(org.self.id, values, { strength });
  const nodes = officeNodes(org, own, root).map((n) =>
    n.self ? { ...n, name: (n.name || tierRow(org.self).self) + ' (εδώ)' } : n,
  );
  const lines = tableRows(nodes, values, open, { strength, stay: marks && new Set(marks.keys()) });
  const out = leftOut(nodes, values);
  const twist = (key: string) =>
    setOpen((cur) => new Set(cur.has(key) ? [...cur].filter((k) => k !== key) : [...cur, key]));
  return (
    <div className="officetable">
      {title && (
        <div className="officetable__head">
          <h2>{title}</h2>
          {aside && <span>{aside}</span>}
        </div>
      )}
      <table className="officetable__table">
        <thead>
          <tr>
            <th scope="col">Γραφείο</th>
            {heads.map((h) => (
              <th key={h} scope="col" className="officetable__num">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <Row
              key={line.key}
              line={line}
              onTwist={() => twist(line.key)}
              mark={marks?.get(line.key)}
              onOpen={
                closed?.has(line.key) ? undefined : () => setScope(line.to, { view: nav.view, params: nav.params })
              }
            />
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Σύνολο</th>
            {total.map((n, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the columns are fixed
              <td key={i} className="officetable__num">
                {n}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
      {out.length > 0 && <p className="officetable__out">Δεν μετράνε εδώ: {out.join(', ')}</p>}
      {note && <p className="officetable__out">{note}</p>}
    </div>
  );
}
