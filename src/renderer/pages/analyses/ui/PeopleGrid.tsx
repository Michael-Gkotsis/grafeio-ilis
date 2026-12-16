// The table of people: the heads, a line for each group, and the rows (the first 25 of a group, then «Δείξε κι άλλα»).
//
// Purpose: `PeopleGrid` draws a `PeopleView`. A row is a memo component that gets only its own data as props (no store); a bar
//   inside a cell is a box scaled by the CSS variable `--bar` (0 to 1), never a width in pixels.
// Does NOT: make the numbers (peopleTable.ts) or ask the worker.
// Owner layer: renderer/pages/analyses. Why: mockup s2; a unit has 100–400 people and the PC is an Atom, so only the first
//   `PEOPLE_ROWS` rows of each group are in the page. EVERY cell has its own class: the page CSS is global, and a rule on
//   a bare tag made other screens slower.
// Covering test: test/analyses-people-screen.test.ts.
import { memo, useState, type CSSProperties } from 'react';
import { cx } from '../../../shared/lib/cx';
import { peopleWord, type PCell, type PGroup, type PRow, type PeopleView } from '../model/peopleTable';

/** How many rows of a group are drawn at first, and how many more each «Δείξε κι άλλα» adds. */
export const PEOPLE_ROWS = 25;

const Cell = memo(function Cell({ c }: { c: PCell }) {
  return (
    <td className={cx('an__pt-c', c.num !== null && 'an__pt-c--num')}>
      {c.bar !== null && (
        <span className="an__pt-track" aria-hidden="true">
          <span className="an__pt-fill" style={{ '--bar': c.bar } as CSSProperties} />
        </span>
      )}
      {c.text}
    </td>
  );
});
const Row = memo(function Row({ r, ids }: { r: PRow; ids: string[] }) {
  return (
    <tr className="an__pt-r" data-person={r.key}>
      <td className="an__pt-name">{r.name}</td>
      {ids.map((id, i) => (
        <Cell key={id} c={r.cells[i]} />
      ))}
    </tr>
  );
});

/** The group: its line (when the table is in groups) and its first rows. */
function Group({
  g,
  grouped,
  cols,
  ids,
  shown,
  more,
}: {
  g: PGroup;
  grouped: boolean;
  cols: number;
  ids: string[];
  shown: number;
  more: () => void;
}) {
  return (
    <>
      {grouped && (
        <tr className="an__pt-g">
          <td className="an__pt-gl" colSpan={cols}>
            {g.line}
          </td>
        </tr>
      )}
      {g.rows.slice(0, shown).map((r) => (
        <Row key={r.key} r={r} ids={ids} />
      ))}
      {g.rows.length > shown && (
        <tr className="an__pt-r">
          <td className="an__pt-name" colSpan={cols}>
            <button type="button" className="an__link" onClick={more}>
              Δείξε κι άλλα ({g.rows.length - shown})
            </button>
          </td>
        </tr>
      )}
    </>
  );
}

/** The table and the sentence under it. */
export function PeopleGrid({ v, grouped }: { v: PeopleView; grouped: boolean }) {
  const [shown, setShown] = useState<Record<string, number>>({});
  const cols = v.heads.length;
  const cut = v.groups.some((g) => g.rows.length > (shown[g.key] ?? PEOPLE_ROWS));
  return (
    <>
      <div className="an__pt-scroll">
        <table className="an__pt">
          <thead>
            <tr>
              <th scope="col" className="an__pt-h">
                {v.heads[0]}
              </th>
              {v.ids.map((id, i) => (
                <th key={id} scope="col" className="an__pt-h an__pt-h--col">
                  {v.heads[i + 1]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {v.groups.map((g) => (
              <Group
                key={g.key}
                g={g}
                grouped={grouped}
                cols={cols}
                ids={v.ids}
                shown={shown[g.key] ?? PEOPLE_ROWS}
                more={() => setShown((s) => ({ ...s, [g.key]: (s[g.key] ?? PEOPLE_ROWS) + PEOPLE_ROWS }))}
              />
            ))}
          </tbody>
        </table>
      </div>
      <p className="an__note" role="status">
        {peopleWord(v.people)}
        {grouped ? ' σε ' + v.groups.length + (v.groups.length === 1 ? ' ομάδα' : ' ομάδες') : ''}
        {cut ? ' · φαίνονται οι πρώτες ' + PEOPLE_ROWS + ' κάθε ομάδας' : ''}
      </p>
    </>
  );
}
