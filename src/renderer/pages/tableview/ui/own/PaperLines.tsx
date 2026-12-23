// The lines of a calculation, as on paper: a sign, a datum and its number in the first row of the table.
//
// Purpose: `PaperLines` with «+ Πρόσθεσε» and the sentence of the order when it matters.
// Does NOT: make the formula (model/paper.ts) or ask for the numbers (model/useOwnCol.ts).
// Owner layer: renderer/pages/tableview.
// Why: a calculation reads like one written on paper: what, how much, from top to bottom.
// Covering test: test/tableview-own-screen.test.ts.
import { type ColText, formulaWords, SIGN_TEXT, type Sign } from '../../../../../core/tableview';
import { Select } from '../../../../shared/ui';
import { emptyRow, formulaOfRows, MAX_PICKS, orderMatters, type PaperRow } from '../../model/paper';
import type { OwnColModel } from '../../model/useOwnCol';

const NUMBER = '#num';
const SIGNS: Sign[] = ['plus', 'minus', 'times', 'div'];

/** The options of the data, under their sections. A function: `Select` reads `<optgroup>` elements only. */
const colOptions = (terms: ColText[]) =>
  [...new Set(terms.map((t) => t.section))].map((s) => (
    <optgroup key={s} label={s}>
      {terms
        .filter((t) => t.section === s)
        .map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
    </optgroup>
  ));

interface LineProps {
  own: OwnColModel;
  row: PaperRow;
  at: number;
}

/** One line. */
function Line({ own, row, at }: LineProps) {
  const rows = own.draft.rows;
  const put = (next: Partial<PaperRow>) => own.change({ rows: rows.map((r, i) => (i === at ? { ...r, ...next } : r)) });
  return (
    <div className="tv__paper-line">
      {at > 0 ? (
        <Select aria-label={'Πράξη ' + (at + 1)} value={row.op} onChange={(e) => put({ op: e.target.value as Sign })}>
          {SIGNS.map((s) => (
            <option key={s} value={s}>
              {SIGN_TEXT[s]}
            </option>
          ))}
        </Select>
      ) : (
        <span />
      )}
      <Select
        aria-label={'Στήλη ' + (at + 1)}
        value={row.num === null ? row.col : NUMBER}
        onChange={(e) => put(e.target.value === NUMBER ? { col: '', num: '' } : { col: e.target.value, num: null })}
      >
        <option value="">Διάλεξε</option>
        {colOptions(own.terms)}
        <option value={NUMBER}>Αριθμός…</option>
      </Select>
      {row.num === null ? (
        <span className="tv__paper-n">{own.first?.numbers[row.col] ?? ''}</span>
      ) : (
        <input
          className="ui-input tv__paper-num"
          aria-label={'Αριθμός ' + (at + 1)}
          inputMode="decimal"
          value={row.num}
          onChange={(e) => put({ num: e.target.value })}
        />
      )}
      {rows.length > 2 ? (
        <button
          type="button"
          className="tv__x"
          aria-label={'Βγάλε τη γραμμή ' + (at + 1)}
          onClick={() => own.change({ rows: rows.filter((_, i) => i !== at) })}
        >
          ×
        </button>
      ) : (
        <span />
      )}
    </div>
  );
}

/** The lines. */
export function PaperLines({ own }: { own: OwnColModel }) {
  const rows = own.draft.rows;
  const f = orderMatters(rows) ? formulaOfRows(rows) : null;
  return (
    <div className="tv__paper">
      {own.first && <p className="tv__paper-row">{own.first.name}</p>}
      {rows.map((row, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the place is what a line stands for
        <Line key={i} own={own} row={row} at={i} />
      ))}
      {rows.length < MAX_PICKS && (
        <button type="button" className="tv__link" onClick={() => own.change({ rows: [...rows, emptyRow()] })}>
          + Πρόσθεσε
        </button>
      )}
      {f && <p className="tv__note">{formulaWords(f, own.texts)}</p>}
    </div>
  );
}
