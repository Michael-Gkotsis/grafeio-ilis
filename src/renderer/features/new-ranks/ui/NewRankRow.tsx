// One line of the window «Νέοι βαθμοί 2027».
//
// Purpose: `NewRankRow`: name, rank of today, category, class or year, new rank (with the reason when there is no
//   proposal) and the ΗΚΑΙ row after the change.
// Does NOT: propose or save (model/).
// Owner layer: renderer/features/new-ranks. Covering test: test/ranks-next-screen.test.ts.
import type { ChangeEvent } from 'react';
import { dmy } from '../../../../core/lib/dates';
import type { RankGroup } from '../../../../core/people/rankGroups';
import type { RankCategory } from '../../../../core/people/rankProposal';
import { itemKey, rankTxt } from '../../../../core/people/ranks';
import { hkRowLabel } from '../../../../shared/unit';
import type { Settings } from '../../../../core/model/settings';
import { Select, type ValueEvent } from '../../../shared/ui';
import type { RankDraft, RankRow } from '../model/view';

const CATEGORIES: [RankCategory, string][] = [
  ['perm', 'Μόνιμος'],
  ['epop', 'ΕΠΟΠ'],
  ['emth', 'ΕΜΘ'],
];

/** Props of `NewRankRow`. */
export interface NewRankRowProps {
  row: RankRow;
  /** The cadre ranks of the list, in groups. */
  groups: RankGroup[];
  settings: Settings;
  /** «ΗΚΑΙ» is open: the column «Γραμμή ΗΚΑΙ» shows. */
  hkai?: boolean;
  onChange: (key: string, patch: RankDraft) => void;
}

/** One line. A change of the category or the year brings the proposal back. */
export function NewRankRow({ row, groups, settings, hkai = true, onChange }: NewRankRowProps) {
  const { person, cat } = row;
  const name = person.last + ' ' + person.first;
  const current = itemKey(person.rank);
  return (
    <tr className="nranks__row">
      <th scope="row" className="nranks__td nranks__name">
        {name}
      </th>
      <td className="nranks__td nranks__now">
        {rankTxt(person)}
        {person.next && (
          <span className="nranks__note">{'Από ' + dmy(person.next.from) + ': ' + person.next.rank}</span>
        )}
      </td>
      <td className="nranks__td">
        <Select
          className="ui-select nranks__cat"
          aria-label={'Κατηγορία: ' + name}
          value={cat}
          onChange={(e: ValueEvent) =>
            onChange(person.key, { cat: e.target.value as RankCategory | '', pick: undefined })
          }
        >
          <option value="">Διάλεξε</option>
          {CATEGORIES.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </Select>
      </td>
      <td className="nranks__td">
        {(cat === 'perm' || cat === 'epop') && (
          <input
            className="ui-input nranks__year"
            inputMode="numeric"
            maxLength={4}
            aria-label={(cat === 'perm' ? 'Σειρά ΑΣΣΥ: ' : 'Έτος κατάταξης: ') + name}
            placeholder={cat === 'perm' ? 'Σειρά' : 'Έτος'}
            value={row.year}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              onChange(person.key, { year: e.target.value.replace(/\D/g, ''), pick: undefined })
            }
          />
        )}
      </td>
      <td className="nranks__td">
        <Select
          className="ui-select nranks__rank"
          aria-label={'Νέος βαθμός: ' + name}
          value={row.rank}
          onChange={(e: ValueEvent) => onChange(person.key, { pick: e.target.value })}
        >
          <option value="" data-keep>
            Διάλεξε βαθμό
          </option>
          <option value={person.rank} data-keep>
            {'Μένει ' + person.rank}
          </option>
          {groups.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.options
                .filter((o) => itemKey(o) !== current)
                .map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
            </optgroup>
          ))}
        </Select>
        {row.why && <span className="nranks__why">{row.why}</span>}
      </td>
      {hkai && <td className="nranks__td nranks__hk">{hkRowLabel(row.hk, settings)}</td>}
    </tr>
  );
}
