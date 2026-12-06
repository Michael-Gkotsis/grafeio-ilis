// Έντυπα › form page, step 3, «Κενός πίνακας»: how many rows and a small grid where the user writes the cells. A row
// can take a soldier or a cadre member (the data columns then fill by themselves); «Βάλε τιμή…» puts a {ΕΤΙΚΕΤΑ} in a
// cell: form items, rows of the value tables of the form, name lists and counts.
// Purpose: `BlankGrid`.
// Does NOT: keep the cells (model/useBlankGrid.ts) or fill the form (core/reports).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup.
// Covering test: test/rep-page.test.ts, test/report-blank.test.ts.
import { memo, useEffect, useMemo, useState } from 'react';
import { shortName, type AppState } from '../../../../../shared/domain';
import { BLANK_MAX, CELLS, listTags, tagKey, whoOf, type Report } from '../../../../../shared/reports';
import { cadreSeat } from '../../../../../shared/rules';
import { metricGroups, rowTag, tagId, tagText, tagsOf, valsUsed } from '../../../../../shared/values';
import { PersonPicker } from '../../../../entities/person';
import { cx } from '../../../../shared/lib/cx';
import { useStore } from '../../../../shared/model';
import { Button, Icon, Segmented, Select } from '../../../../shared/ui';
import { useBlankGrid, type BlankGridProps } from '../../model/useBlankGrid';

const TAG_IN = /\{[^{}]+\}/; // a cell with a {ΕΤΙΚΕΤΑ} looks different in the grid

interface BlankCellProps {
  i: number;
  j: number;
  v: string;
  label: string;
  /** The value the app gives for this cell (grey). */
  ph?: string;
  put: (i: number, j: number, t: string) => void;
  paste: (i: number, j: number, text: string) => void;
  onFocus: (i: number, j: number) => void;
}

const BlankCell = memo(function BlankCell({ i, j, v, label, ph, put, paste, onFocus }: BlankCellProps) {
  const [t, setT] = useState<string>(v);
  useEffect(() => setT(v), [v]);
  return (
    <input
      className={cx('ui-input', TAG_IN.test(t) && 'is-tag')}
      aria-label={label}
      placeholder={ph || undefined}
      maxLength={200}
      value={t}
      data-i={i}
      data-j={j}
      onChange={(e) => setT(e.target.value)}
      onFocus={() => onFocus(i, j)}
      onBlur={() => {
        if (t !== v) put(i, j, t);
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const td = e.currentTarget.closest('td');
        (
          td?.parentElement?.nextElementSibling?.children[td.cellIndex]?.querySelector('input') || e.currentTarget
        ).focus();
      }}
      onPaste={(e) => {
        const x: string = e.clipboardData?.getData('text') || '';
        if (/[\t\n]/.test(x.replace(/\r?\n$/, ''))) {
          e.preventDefault();
          paste(i, j, x);
        }
      }}
    />
  );
});

// «Λίστες ονομάτων»: {ΛΙΣΤΑ ΕΥ}, {ΛΙΣΤΑ ΕΥ ΣΗΜΕΡΑ}… (names in one cell, with commas between them)
const LIST_TAGS = listTags();
// the 3-line header, the signatures, the sheet group and the total of people have no meaning in a cell
const VAL_CELLS = CELLS.filter((c) => !['head', 'sigs', 'group', 'count'].includes(c.k));

// «Βάλε τιμή…»: form items, rows of the value tables of the form and counts (as in the value tables) that go into the
// cell as a {ΕΤΙΚΕΤΑ}
function ValuePick({ r, put }: { r: Report; put: (tag: string) => void }) {
  const { state } = useStore();
  const groups = useMemo(() => metricGroups(state), [state.settings]);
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
        group: g.group,
        items: g.items.filter((m) => {
          const id = tagId(m.label);
          if (!id || seen.has(id)) return false;
          seen.add(id);
          return true;
        }),
      }))
      .filter((g) => g.items.length);
  }, [groups, rows]);
  return (
    <Select
      className="ui-select rep-grid__val"
      search={true}
      aria-label="Βάλε τιμή από την εφαρμογή στο κελί"
      data-tip={
        'Βάζει μια {ΕΤΙΚΕΤΑ} στο κελί που έγραφες (ή στο πρώτο κελί): όταν βγει το έντυπο γράφεται η τιμή. Η προεπισκόπηση τη δείχνει ήδη.'
      }
      value=""
      onChange={(e) => e.target.value && put(e.target.value)}
    >
      <option value="">Βάλε τιμή…</option>
      <optgroup label="Στοιχεία εντύπου">
        {VAL_CELLS.map((c) => (
          <option key={c.k} value={c.tag}>
            {c.label}
          </option>
        ))}
      </optgroup>
      {rows.length > 0 && (
        <optgroup label="Γραμμές των πινάκων τιμών">
          {rows.map((x) => (
            <option key={x.tag} value={x.tag}>
              {x.label}
            </option>
          ))}
        </optgroup>
      )}
      <optgroup label="Λίστες ονομάτων">
        {LIST_TAGS.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </optgroup>
      {ms.map((g) => (
        <optgroup key={g.group} label={'Μετρήσεις · ' + g.group}>
          {g.items.map((m) => (
            <option key={m.id} value={tagText(m.label)}>
              {m.label}
            </option>
          ))}
        </optgroup>
      ))}
    </Select>
  );
}

// the row of the grid with a person (`BuildOpts.who`): the name in the heading of the row, with ✕ to take it out
const whoName = (s: AppState, ref: string | null) => {
  const w = whoOf(s, ref);
  return !w ? 'Σβησμένο άτομο' : w.kind === 'people' ? shortName(w.x) : shortName(cadreSeat(w.x, 0));
};

/** «Γραμμές από λίστα», «Γραμμές», «Βάλε τιμή…» and the grid of the cells of a «Κενός πίνακας». */
export function BlankGrid(props: BlankGridProps) {
  const { o, r } = props;
  const m = useBlankGrid(props);
  const { state, pk, setPk, n, min, heads, sc, txt, setTxt, setSrc, srcN, who, setWho, people, pick, day, ph } = m;
  const { put, paste, rows, onFocus, insert } = m;
  return (
    <div className="rep-grid">
      <div className="rep-grid__bar">
        <span className="field__label">Γραμμές από λίστα</span>
        <Segmented
          small={true}
          value={o.src || ''}
          onChange={setSrc}
          items={[
            { value: '', label: 'Καμία' },
            { value: 'people', label: 'Στρατιώτες' },
            { value: 'cadre', label: 'Στελέχη' },
          ]}
        />
        {o.src && (
          <small className="muted">
            {'Τα φίλτρα στο «Οι γραμμές» (τώρα '}
            {srcN}).
          </small>
        )}
      </div>
      <div className="rep-grid__bar">
        <label className="field__label" htmlFor="b-nrows">
          {o.src ? 'Δικές σου γραμμές από κάτω' : 'Γραμμές'}
        </label>
        <input
          id="b-nrows"
          type="number"
          min={min}
          max={BLANK_MAX}
          className="ui-input rep-n"
          value={txt}
          onChange={(e) => {
            setTxt(e.target.value);
            const x = +e.target.value;
            if (e.target.value !== '' && Number.isInteger(x) && x >= min && x <= BLANK_MAX && x !== n) rows(x);
          }}
          onBlur={() => setTxt(String(n))}
        />
        <ValuePick r={r} put={insert} />
        <small className="muted">
          {'Ως '}
          {BLANK_MAX}. Γράψε στα κελιά ή άφησέ τα κενά για το χέρι· μπορείς να επικολλήσεις από το Excel. Με «Βάλε
          τιμή…» ένα κελί παίρνει ημερομηνία, αριθμό κ.ά. από την εφαρμογή. Το κουμπί του ατόμου στη γραμμή δένει
          στρατιώτη ή στέλεχος: οι στήλες Βαθμός, Όνομα, ΑΣΜ… γεμίζουν μόνες τους, ό,τι γράψεις νικά.
        </small>
      </div>
      {pk != null && (
        <div className="rep-grid__pick">
          <b>
            {'Γραμμή '}
            {pk + 1}
          </b>
          <PersonPicker
            id="b-who"
            value={null}
            people={people}
            date={day}
            placeholder="Επώνυμο, όνομα ή ΑΣΜ…"
            autoFocus={true}
            onChange={pick}
          />
          <Button size="sm" variant="ghost" onClick={() => setPk(null)}>
            Άκυρο
          </Button>
        </div>
      )}
      {/** biome-ignore lint/a11y/useSemanticElements: frozen DOM, the same markup and keys as before the move */}
      {/** biome-ignore lint/a11y/noNoninteractiveTabindex: frozen DOM, the same markup and keys as before the move */}
      <div ref={sc} className="rep-grid__sc" tabIndex={0} role="group" aria-label="Κελιά του πίνακα">
        <table className="rep-grid__t">
          <thead>
            <tr>
              <th scope="col" aria-label="Γραμμή"></th>
              {heads.map((c, j) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: frozen DOM, the same markup and keys as before the move
                <th key={j} scope="col" title={c.h}>
                  {c.h || '\u00a0'}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: n }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: frozen DOM, the same markup and keys as before the move
              <tr key={i}>
                <th scope="row">
                  <span className="rep-grid__r">
                    <button
                      type="button"
                      className="rep-grid__who"
                      aria-label={'Άτομο για τη γραμμή ' + (i + 1)}
                      data-tip="Στρατιώτης ή στέλεχος σε αυτή τη γραμμή"
                      onClick={() => setPk(i)}
                    >
                      {Icon.people}
                    </button>
                    {who[i] && (
                      <span className="rep-grid__nm" title={whoName(state, who[i])}>
                        <span>{whoName(state, who[i])}</span>
                        <button
                          type="button"
                          aria-label={'Βγάλε το άτομο από τη γραμμή ' + (i + 1)}
                          onClick={() => setWho(i, null)}
                        >
                          ✕
                        </button>
                      </span>
                    )}
                    <span>{i + 1}</span>
                  </span>
                </th>
                {heads.map((c, j) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: frozen DOM, the same markup and keys as before the move
                  <td key={j}>
                    <BlankCell
                      i={i}
                      j={j}
                      ph={ph[i]?.[j]}
                      v={o.grid?.[i]?.[j] ?? ''}
                      label={'Γραμμή ' + (i + 1) + ', ' + (c.h || 'στήλη ' + (j + 1))}
                      put={put}
                      paste={paste}
                      onFocus={onFocus}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
