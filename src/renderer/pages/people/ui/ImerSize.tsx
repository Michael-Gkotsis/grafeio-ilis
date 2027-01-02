// The hidden rows that keep the columns of the «Ημερολόγιο κωλυομένων» as wide as with every soldier drawn.
// Purpose: `ImerSize`: the longest texts of each column and the two totals lines, with no height (`.imer__size`).
// Does NOT: show anything or decide which rows are drawn (shared/ui `useParts`).
// Owner layer: renderer/pages/people. Why: the columns of this table follow their texts, so with the rows drawn in
//   parts they would change width while the user scrolls.
// Covering test: test/imer-parts.test.ts.
import type { ReactNode } from 'react';
import type { ImerPart } from '../../../../shared/imer';
import { fitTexts } from '../model/view';

const stack = (texts: string[]) => fitTexts(texts).map((t) => <div key={t}>{t}</div>);

/** `groups` = the blocks of the grid; `tot` = the Π / Α lines, made by the caller. */
export function ImerSize({ groups, tot }: { groups: ImerPart[]; tot: ReactNode }) {
  const people = groups.flatMap((g) => g.g.rows);
  return (
    <tbody className="imer__size" aria-hidden="true">
      <tr>
        <td className="imer__n" />
        <td>{stack(people.map((p) => p.rank))}</td>
        <td>{stack(people.map((p) => p.spec || ''))}</td>
        {/* scope: the surnames are bold only with it (legacy.css), and bold letters are wider */}
        <th scope="row" className="imer__l">
          {stack(people.map((p) => p.last))}
        </th>
        <td className="imer__l">{stack(people.map((p) => p.first))}</td>
        {(groups[0]?.cells[0] || []).map((_, k) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: one column for each day, the place is the identity
          <td key={k} className="imer__c">
            {stack(groups.flatMap((g) => g.cells.map((row) => row[k].code)))}
          </td>
        ))}
      </tr>
      {tot}
    </tbody>
  );
}
