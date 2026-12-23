// Έντυπα › form page, «Στήλες», «Κενός πίνακας» (plan section 4.4, picture 16): «Γραμμές από» a list, how many own
// rows (− n +), the grid where the user writes the cells, the panel «Το κελί που διάλεξες» (a value that changes by
// itself as a {ΕΤΙΚΕΤΑ}: form items, rows of the tables with numbers, name lists and counts; the person of the row;
// «Άδειασέ το») and one banner for a table that is ready in Excel.
// Purpose: `BlankGrid`.
// Does NOT: keep the cells (model/useBlankGrid.ts) or fill the form (core/reports).
// Owner layer: renderer/pages/reports. Why: the old screen had a 5-line help text and the values in a list far from
//   the cell; the grid stays, because the paper cannot say where a cell is when the table has no headings.
// Covering test: test/reports-blank-step.test.ts, test/rep-page.test.ts, test/report-blank.test.ts.
import { memo, useEffect, useState } from 'react';
import { shortName, type AppState } from '../../../../../shared/domain';
import { BLANK_MAX, whoOf } from '../../../../../shared/reports';
import { cadreSeat } from '../../../../../shared/rules';
import { PersonPicker } from '../../../../entities/person';
import { sidesOf } from '../../../../shared/lib/functions';
import { cx } from '../../../../shared/lib/cx';
import { Alert, Button, Icon, Segmented } from '../../../../shared/ui';
import { kindShown } from '../../model/repShown';
import { useBlankGrid, type BlankGridModel, type BlankGridProps } from '../../model/useBlankGrid';
import { quickValues, ValuePick } from './ValuePick';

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

// the row of the grid with a person (`BuildOpts.who`): the name in the heading of the row, with ✕ to take it out
const whoName = (s: AppState, ref: string | null) => {
  const w = whoOf(s, ref);
  return !w ? 'Σβησμένο άτομο' : w.kind === 'people' ? shortName(w.x) : shortName(cadreSeat(w.x, 0));
};

// «Γραμμές από» a list, and how many own rows
function rowsBars(m: BlankGridModel, o: BlankGridProps['o']) {
  const { n, min, txt, setTxt, setSrc, srcN, rows, state } = m;
  const lists = [
    { value: 'people' as const, label: 'Στρατιώτες' },
    { value: 'cadre' as const, label: 'Στελέχη' },
  ].filter((x) => x.value === o.src || kindShown(state.settings, x.value));
  const step = (by: number) => rows(Math.max(min, Math.min(BLANK_MAX, n + by)));
  return (
    <>
      <div className="rep-grid__bar">
        <span className="field__label">Γραμμές από</span>
        <Segmented
          small={true}
          label="Γραμμές από λίστα"
          value={o.src || ''}
          onChange={setSrc}
          items={[{ value: '', label: 'Καμία λίστα' }, ...lists]}
        />
        {o.src && (
          <small className="muted">
            {'Μία γραμμή για καθέναν που περνά τους όρους στο «Οι γραμμές» (τώρα '}
            {srcN}).
          </small>
        )}
      </div>
      <div className="rep-grid__bar">
        <label className="field__label" htmlFor="b-nrows">
          {o.src ? 'Δικές σου γραμμές από κάτω' : 'Γραμμές'}
        </label>
        <span className="repgrid__step">
          <Button
            size="icon"
            variant="outline"
            aria-label="Μία γραμμή λιγότερη"
            disabled={n <= min}
            why={min ? 'Χρειάζεται τουλάχιστον μία γραμμή' : 'Δεν έχει δικές σου γραμμές'}
            onClick={() => step(-1)}
          >
            −
          </Button>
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
          <Button
            size="icon"
            variant="outline"
            aria-label="Μία γραμμή ακόμα"
            disabled={n >= BLANK_MAX}
            why={'Ως ' + BLANK_MAX + ' γραμμές'}
            onClick={() => step(1)}
          >
            +
          </Button>
        </span>
        <small className="muted">Ό,τι αφήσεις κενό βγαίνει κενό, για γράψιμο με το χέρι.</small>
      </div>
    </>
  );
}

// «Το κελί που διάλεξες»: a value that changes by itself, the person of its row, «Άδειασέ το»
function cellPanel(m: BlankGridModel, { o, r }: BlankGridProps) {
  const { cur, heads, insert, setPk, put, who, state } = m;
  if (!cur)
    return (
      <p className="note repgrid__none">
        Πάτα σε ένα κελί και γράψε. Enter = το κελί από κάτω. Εδώ του βάζεις μετά μια τιμή που αλλάζει μόνη της
        (ημερομηνία, αριθμό, όνομα).
      </p>
    );
  const full = !!(o.grid?.[cur.i]?.[cur.j] || '');
  return (
    <section className="repgrid__cell" aria-label="Το κελί που διάλεξες">
      <div className="repgrid__cellhead">
        <b>Το κελί που διάλεξες</b>
        <span className="muted">
          {'γραμμή '}
          {cur.i + 1}
          {', '}
          {heads[cur.j]?.h || 'στήλη ' + (cur.j + 1)}
        </span>
        <Button
          size="sm"
          variant="ghost"
          className="repgrid__clear"
          disabled={!full}
          why="Το κελί είναι ήδη άδειο"
          onClick={() => put(cur.i, cur.j, '')}
        >
          Άδειασέ το
        </Button>
      </div>
      <div className="repgrid__vals">
        <span className="muted">Βάλε τιμή που αλλάζει μόνη της:</span>
        {quickValues(state.settings).map((q) => (
          <button key={q.tag} type="button" className="ui-chip ui-chip--sm" onClick={() => insert(q.tag)}>
            {q.label}
          </button>
        ))}
        <ValuePick r={r} put={insert} />
      </div>
      <div className="repgrid__vals">
        <span className="muted">Η γραμμή παίρνει τα στοιχεία ενός ατόμου (βαθμό, όνομα, ΑΣΜ…):</span>
        <Button size="sm" variant="outline" onClick={() => setPk(cur.i)}>
          {who[cur.i] ? 'Άλλο άτομο στη γραμμή…' : 'Άτομο της γραμμής…'}
        </Button>
      </div>
    </section>
  );
}

// the tip of the person button names only the sides that show
const whoTip = (st: AppState['settings']) => {
  const sides = sidesOf(st);
  const who = sides === 'all' ? 'Στρατιώτης ή στέλεχος' : sides === 'c' ? 'Στέλεχος' : 'Στρατιώτης';
  return who + ' σε αυτή τη γραμμή';
};

// a row of the grid: the person button, the name of the person, the number, and the cells
function gridRow(m: BlankGridModel, o: BlankGridProps['o'], i: number) {
  const { state, heads, who, setWho, setPk, ph, put, paste, onFocus, cur } = m;
  return (
    <tr key={i} className={cur?.i === i ? 'is-cur' : undefined}>
      <th scope="row">
        <span className="rep-grid__r">
          <button
            type="button"
            className="rep-grid__who"
            aria-label={'Άτομο για τη γραμμή ' + (i + 1)}
            data-tip={whoTip(state.settings)}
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
        // biome-ignore lint/suspicious/noArrayIndexKey: a cell has no id; its place in the grid is what it is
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
  );
}

/** «Γραμμές από», «Γραμμές», the grid of the cells, the chosen cell and the Excel banner of a «Κενός πίνακας». */
export function BlankGrid(props: BlankGridProps) {
  const { o } = props;
  const m = useBlankGrid(props);
  const { pk, setPk, n, heads, sc, people, pick, day } = m;
  const [pasteSaid, setPasteSaid] = useState(false);
  const toFirst = () => {
    (sc.current?.querySelector('input[data-i="0"][data-j="0"]') as HTMLInputElement | null)?.focus();
    setPasteSaid(true);
  };
  return (
    <div className="rep-grid">
      {rowsBars(m, o)}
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
      {/** biome-ignore lint/a11y/useSemanticElements: a scroll box with a name; a fieldset cannot scroll a table */}
      {/** biome-ignore lint/a11y/noNoninteractiveTabindex: the box scrolls with the keys when it has more rows than fit */}
      <div ref={sc} className="rep-grid__sc" tabIndex={0} role="group" aria-label="Κελιά του πίνακα">
        <table className="rep-grid__t">
          <thead>
            <tr>
              <th scope="col" aria-label="Γραμμή"></th>
              {heads.map((c, j) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: a column has no id; its place is what it is
                <th key={j} scope="col" title={c.h}>
                  {c.h || ' '}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{Array.from({ length: n }, (_, i) => gridRow(m, o, i))}</tbody>
        </table>
      </div>
      {cellPanel(m, props)}
      <Alert tone="info">
        <div>
          <b>Έχεις τον πίνακα έτοιμο στο Excel;</b> Αντίγραψέ τον εκεί και πάτα «Επικόλληση από Excel».{' '}
          {pasteSaid && <b role="status">Τώρα πάτα Ctrl+V: γεμίζει από το πρώτο κελί και κάτω.</b>}
          <span className="repgrid__paste">
            <Button size="sm" variant="outline" onClick={toFirst}>
              Επικόλληση από Excel
            </Button>
          </span>
        </div>
      </Alert>
    </div>
  );
}
