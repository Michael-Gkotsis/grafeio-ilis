// The quiet table of a card of «Σήμερα».
//
// Purpose: `TodayTable` draws `cardTable`, keeps the first columns that fit; one link says the rows and columns left out.
// Does NOT: sort, press numbers or count.
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-today-screen.test.ts.
import { useLayoutEffect, useRef, useState } from 'react';
import { moreWords, type CardTable } from '../../model/todayTable';
import { useWidth } from './useWidth';

/** Takes columns from the end until the table fits its box. */
function useFitColumns(total: number, sign: string) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const key = sign + ':' + width;
  const [fit, setFit] = useState({ key, n: total });
  const n = fit.key === key ? Math.min(fit.n, total) : total;
  useLayoutEffect(() => {
    const el = box.current;
    const table = el?.firstElementChild as HTMLElement | null;
    if (el && table && width && n > 1 && table.offsetWidth > el.clientWidth) setFit({ key, n: n - 1 });
  });
  return { box, n };
}

/** The table and the link under it. */
export function TodayTable({ table, label, onOpen }: { table: CardTable; label: string; onOpen: () => void }) {
  const { box, n } = useFitColumns(table.head.length, table.head.join('|'));
  const cut = table.head.length - n;
  const cls = (i: number) => (table.words[i] ? 'tvt__words' : 'tvt__n');
  return (
    <>
      <div className="tvt__fit" ref={box}>
        <table className="tvt__t" aria-label={label}>
          <thead>
            <tr>
              <th scope="col" className="tvt__words">
                {table.rowHead}
              </th>
              {table.head.slice(0, n).map((name, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: a column is its place
                <th key={i} scope="col" className={cls(i)}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r) => (
              <tr key={r.key} className={r.group ? 'tvt__group' : undefined}>
                <th scope="row" className="tvt__words">
                  {r.weekday && <span className="tvt__dow">{r.weekday} </span>}
                  {r.label}
                </th>
                {r.cells.slice(0, n).map((c, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a cell is its column
                  <td key={i} className={cls(i)}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {table.total && (
            <tfoot>
              <tr>
                <th scope="row" className="tvt__words">
                  Σύνολο
                </th>
                {table.total.slice(0, n).map((c, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a cell is its column
                  <td key={i} className={cls(i)}>
                    {c}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {(table.more > 0 || cut > 0) && (
        <button type="button" className="tvt__more" onClick={onOpen}>
          {moreWords(table.line, table.more, cut)}
        </button>
      )}
    </>
  );
}
