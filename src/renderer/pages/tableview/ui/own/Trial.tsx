// «Δοκιμή»: the first rows of the table with the numbers in the formula.
//
// Purpose: `Trial`.
// Does NOT: compute (model/ownLive.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-own-screen.test.ts.
import type { TrialLine } from '../../model/ownLive';

/** The trial; nothing while the formula is not whole. */
export function Trial({ lines, title = 'Δοκιμή με τις πρώτες γραμμές' }: { lines: TrialLine[]; title?: string }) {
  if (!lines.length) return null;
  return (
    <>
      <h3 className="tv__lbl">{title}</h3>
      <table className="tv__own-trial">
        <tbody>
          {lines.map((l) => (
            <tr key={l.key} className={l.total ? 'tv__own-total' : undefined}>
              <th scope="row">{l.name}</th>
              <td className="tv__own-work">{l.work}</td>
              <td className="tv__own-result">{l.result}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
