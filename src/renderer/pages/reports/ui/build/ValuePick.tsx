// Έντυπα › form page, «Κενός πίνακας»: the values of the app that go into a cell as a {ΕΤΙΚΕΤΑ}: form items, rows of
// the tables with numbers of the form, name lists and counts (as in the tables with numbers).
// Purpose: `ValuePick`, `quickValues`; what belongs to a closed function is not offered (model/repShown.ts).
// Does NOT: put the tag into the cell (model/useBlankGrid.ts `insert`) or work out a value (core/reports).
// Owner layer: renderer/pages/reports. Why: split from BlankGrid.tsx (file size); the same list as before.
// Covering test: test/reports-blank-step.test.ts, test/report-blank-tags.test.ts.
import { useMemo } from 'react';
import { CELLS, listTags, tagKey, type Report } from '../../../../../shared/reports';
import { metricGroups, rowTag, tagId, tagText, tagsOf, valsUsed } from '../../../../../shared/values';
import type { Settings } from '../../../../../core/model/settings';
import { cellShown, countOffered, groupTitle, listShown, metricLabel, shortNamed } from '../../model/repShown';
import { useStore } from '../../../../shared/model';
import { Select } from '../../../../shared/ui';

// «Λίστες ονομάτων»: {ΛΙΣΤΑ ΕΥ}, {ΛΙΣΤΑ ΕΥ ΣΗΜΕΡΑ}… (names in one cell, with commas between them)
const LIST_TAGS = listTags();
// the 3-line header, the signatures, the sheet group and the total of people have no meaning in a cell
const VAL_CELLS = CELLS.filter((c) => !['head', 'sigs', 'group', 'count'].includes(c.k));

// «Βάλε τιμή…»: form items, rows of the value tables of the form and counts (as in the value tables) that go into the
// cell as a {ΕΤΙΚΕΤΑ}
/** «Άλλη τιμή…»: every value of the app a cell can take, in groups, with a search. `put` gets the tag without braces. */
export function ValuePick({ r, put }: { r: Report; put: (tag: string) => void }) {
  const { state } = useStore();
  const st = state.settings;
  const groups = useMemo(() => metricGroups(state), [st, state.ownFields]);
  const rows = useMemo(
    () =>
      [...tagsOf(valsUsed(r.vals), (id: string) => !!tagKey(id)).map.values()].map((e) => ({
        tag: rowTag(e.t.rows[e.i]),
        label: e.t.rows[e.i].label || rowTag(e.t.rows[e.i]),
      })),
    [r.vals],
  );
  // a count with the same tag as a form item, a row of a value table or an earlier count stays out of the list (it
  // would take the value of the other one)
  const ms = useMemo(() => {
    const seen = new Set([...VAL_CELLS.map((c) => tagId(c.tag)), ...rows.map((x) => tagId(x.tag))]);
    return groups
      .map((g) => ({
        group: groupTitle(st, g.group),
        items: g.items.filter((m) => {
          if (!countOffered(st, m)) return false;
          const id = tagId(m.label);
          if (!id || seen.has(id)) return false;
          seen.add(id);
          return true;
        }),
      }))
      .filter((g) => g.items.length);
  }, [groups, rows, st]);
  return (
    <Select
      className="ui-select rep-grid__val"
      search={true}
      aria-label="Άλλη τιμή από την εφαρμογή στο κελί"
      data-tip={
        'Βάζει μια {ΕΤΙΚΕΤΑ} στο κελί που έγραφες (ή στο πρώτο κελί): όταν βγει το έντυπο γράφεται η τιμή. Η προεπισκόπηση τη δείχνει ήδη.'
      }
      value=""
      onChange={(e) => e.target.value && put(e.target.value)}
    >
      <option value="">Άλλη τιμή…</option>
      <optgroup label="Στοιχεία εντύπου">
        {VAL_CELLS.filter((c) => cellShown(st, c.k)).map((c) => (
          <option key={c.k} value={c.tag}>
            {shortNamed(st, c.label)}
          </option>
        ))}
      </optgroup>
      {rows.length > 0 && (
        <optgroup label="Γραμμές των πινάκων με αριθμούς">
          {rows.map((x) => (
            <option key={x.tag} value={x.tag}>
              {x.label}
            </option>
          ))}
        </optgroup>
      )}
      <optgroup label="Λίστες ονομάτων">
        {LIST_TAGS.filter((t) => listShown(st, t)).map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </optgroup>
      {ms.map((g) => (
        <optgroup key={g.group} label={'Μετρήσεις · ' + g.group}>
          {g.items.map((m) => (
            <option key={m.id} value={tagText(m.label)}>
              {metricLabel(st, m.id, m.label)}
            </option>
          ))}
        </optgroup>
      ))}
    </Select>
  );
}

/** The values a cell takes most often, as buttons next to «Άλλη τιμή…». */
export const quickValues = (st: Pick<Settings, 'hide'>) =>
  ['date', 'placeDate', 'officer']
    .map((k) => VAL_CELLS.find((c) => c.k === k))
    .filter((c): c is (typeof VAL_CELLS)[number] => !!c && cellShown(st, c.k))
    .map((c) => ({ tag: c.tag, label: c.label.replace(/ \(.*\)$/, '') }));
