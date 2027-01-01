// The tab «Πίνακας» of a total: one line for each office, ▸ opens its θάλαμοι and the offices under it.
//
// Purpose: `TotalCover`.
// Does NOT: count (model/total.ts) or draw the number cells itself (CoverCells).
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-total.test.ts.
import { useMemo, useState, type CSSProperties } from 'react';
import { officeNodes, tierRow, type OfficeNode } from '../../../../core/org';
import { useOrg, useScope } from '../../../shared/model';
import { leftOut } from '../../../widgets/office-table';
import { totalTable, type OfficeCover, type TotalLine } from '../model/total';
import { Cells, coverHeads, type Columns } from './CoverCells';
import { CoverTools } from './CoverTab';
import { useShowOffice } from './useShowOffice';

const NONE = 'Δεν έχει σχεδιάσει θαλάμους';

interface RowProps {
  row: TotalLine;
  t: Columns;
  onTwist: () => void;
}

function Row({ row, t, onTwist }: RowProps) {
  const show = useShowOffice();
  const { line, depth, room } = row;
  const press = room ? (line.open === undefined ? null : () => show(row.to, line.open)) : () => show(row.to);
  return (
    <tr>
      <th
        scope="row"
        className={depth ? 'cover__sub' : undefined}
        style={depth ? ({ '--cover-depth': depth } as CSSProperties) : undefined}
      >
        <span className="cover__name">
          {row.twist && (
            <button
              type="button"
              className="cover__tw"
              aria-expanded={row.twist === 'open'}
              aria-label={'Οι θάλαμοι: ' + line.name}
              onClick={onTwist}
            >
              {row.twist === 'open' ? '▾' : '▸'}
            </button>
          )}
          {press ? (
            <button type="button" className="rooms__link" onClick={press}>
              {line.name}
            </button>
          ) : (
            line.name
          )}
        </span>
      </th>
      <Cells line={line} t={t} none={room ? undefined : NONE} />
    </tr>
  );
}

/** The offices of the total as the tables of the other totals show them. */
function useNodes(covers: Map<string, OfficeCover>): OfficeNode[] {
  const { org } = useOrg();
  const { root } = useScope();
  return useMemo(() => {
    if (!org) return [];
    return officeNodes(org, covers.has(org.self.id), root).map((n) =>
      n.self ? { ...n, name: (n.name || tierRow(org.self).self) + ' (εδώ)' } : n,
    );
  }, [org, root, covers]);
}

export function TotalCover({ covers }: { covers: Map<string, OfficeCover> }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const nodes = useNodes(covers);
  const t = totalTable(nodes, covers, open);
  const heads = coverHeads(t);
  const out = leftOut(nodes, new Map([...covers.keys()].map((id) => [id, []])));
  const twist = (key: string) =>
    setOpen((cur) => new Set(cur.has(key) ? [...cur].filter((k) => k !== key) : [...cur, key]));
  return (
    <div className="cover">
      <CoverTools />
      <div className="cover__box">
        <table className="cover__table cover__table--total">
          <thead>
            <tr>
              <th scope="col">Γραφείο</th>
              {heads.map((h, i) => (
                <th key={h} scope="col" className={i && i < heads.length - 1 ? 'cover__num' : undefined}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.lines.map((row) => (
              <Row key={row.key} row={row} t={t} onTwist={() => twist(row.key)} />
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{t.total.name}</th>
              <Cells line={t.total} t={t} />
            </tr>
          </tfoot>
        </table>
      </div>
      {out.length > 0 && <p className="cover__out">Δεν μετράνε εδώ: {out.join(', ')}</p>}
    </div>
  );
}
